import re
import os
import httpx
import chromadb
import shutil

from typing import Any, Dict, Optional
from fastapi import FastAPI, Depends, HTTPException, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from chromadb.utils import embedding_functions
from sqlalchemy.orm import Session
from sqlalchemy import desc
from contextlib import asynccontextmanager

from app.models import ProjectionScenario, FixedExpense, UserProfile, FixedExpenseCategory, create_tables, get_db 
from app.schemas import AnalysisRequest, AnalysisResponse, AnalysisTotals, SavingsGoalEvaluation, Prompt
from app.prompt_llm import build_prompt, normalize_output, recuperar_contexto
from app.scenarios import generar_escenario_base, generar_escenario_optimista, generar_escenario_pesimista, normalize_scenario, extract_monthly_goal
from app.user import get_or_create_user_profile_by_rut, sync_fixed_expenses_from_payload


OLLAMA_URL = os.getenv("OLLAMA_URL", "http://llm:11434")
BASE_DIR = os.path.dirname(__file__)
CHROMA_PATH = os.path.join(BASE_DIR, "chroma_db")
COLLECTION_NAME = "finanzas_cl"

# Embeddings livianos de Chroma (ONNX, sin sentence-transformers)
embedder = embedding_functions.DefaultEmbeddingFunction()

chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)

collection = chroma_client.get_or_create_collection(
    name=COLLECTION_NAME,
    metadata={"hnsw:space": "cosine"},
    embedding_function=embedder,
)

# Inicialización de FastAPI
app = FastAPI(
    title="Asistente Financiero LLM - Backend Inicial",
    description="/api para la recopilación y organización de datos financieros (HU-001)."
)

# Permitir conexión desde frontend o pruebas locales
app.add_middleware(
    CORSMiddleware,
    # Mantengo el origen "*" que ya tenías, aunque es recomendable especificar la URL del frontend.
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/analisis/llm")
async def analisis_llm(body: Prompt):
    """
    Endpoint que usa RAG + LLM instruct desde Ollama.
    """
    prompt = build_prompt(collection, body.question)

    payload = {
        "model": "gemma2:2b-instruct-q4_0",
        "prompt": prompt,
        "stream": False
    }

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(f"{OLLAMA_URL}/api/generate", json=payload)
            data = response.json()
            answer = data.get("response", "")
            answer = normalize_output(answer)
    except Exception as e:
        return {"error": f"Error llamando a Ollama: {str(e)}"}
    print(f"Respuesta de Ollama: {answer}")
    return {"answer": answer}


@app.delete("/api/admin/chromadb/reset")
def reset_chromadb():
    chroma_path = CHROMA_PATH

    try:
        if os.path.exists(chroma_path):
            shutil.rmtree(chroma_path)

        return {
            "status": "ok",
            "message": "ChromaDB eliminado completamente"
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error reseteando ChromaDB: {str(e)}"
        )

@app.get("/api/")
def root():
    return {"status": "ok", "msg": "Asistente financiero funcionando."}

@app.get("/api/debug/rag")
def debug_rag(question: str):
    contexto = recuperar_contexto(collection, question)
    return {"contexto_usado": contexto}

@app.get("/api/debug/rag/info")
def debug_rag_info():
    try:
        total = collection.count()
        cols = [c.name for c in chroma_client.list_collections()]
        return {
            "chroma_path": CHROMA_PATH,
            "collections": cols,
            "total_documentos_en_collection": total,
        }
    except Exception as e:
        return {"error": str(e), "chroma_path": CHROMA_PATH}
    

@app.post("/api/analisis/diagnostico", response_model=AnalysisResponse)
def analysis_diagnostic(
    payload: AnalysisRequest,
    db: Session = Depends(get_db),
):
    # 1) Obtener o crear el perfil del usuario según rut
    user_profile = get_or_create_user_profile_by_rut(db=db, payload=payload)
# 🔹 NUEVO: sincronizar gastos fijos a partir del payload
    sync_fixed_expenses_from_payload(db=db, user_profile=user_profile, payload=payload)
    # 2) Cálculos base
    total_income = payload.monthlyIncome + payload.additionalIncome
    total_expenses = (
        payload.housing
        + payload.utilities
        + payload.food
        + payload.transportation
        + payload.insurance
        + payload.otherExpenses
        + (payload.debtMonthlyPayment if payload.hasDebts else 0)
    )
    base_balance = total_income - total_expenses
    base_savings = max(0, base_balance)

    # 3) Gastos fijos registrados en BD
    fixed_expenses = (
        db.query(FixedExpense)
        .filter(FixedExpense.user_profile_id == user_profile.id)
        .all()
    )
    fixed_expenses_total = float(
        sum(fe.amount for fe in fixed_expenses)
    ) if fixed_expenses else 0.0

    # 4) Evaluación de meta de ahorro (status y mensajes en español para el usuario)
    if payload.monthlySavingsGoal <= 0:
        savings_eval = SavingsGoalEvaluation(
            status="sin_meta",
            message=(
                "No definiste una meta de ahorro mensual. "
                "Te recomendaré una en base a tu capacidad actual."
            ),
        )
    elif base_savings >= payload.monthlySavingsGoal:
        savings_eval = SavingsGoalEvaluation(
            status="cumple",
            message=(
                "Con tu situación actual puedes cumplir "
                "tu meta de ahorro mensual."
            ),
        )
    else:
        savings_eval = SavingsGoalEvaluation(
            status="no_cumple",
            message=(
                "Tu meta de ahorro es mayor a tu capacidad actual. "
                "Revisa gastos o ajusta la meta."
            ),
        )

    # 5) Generar escenarios
    base_scenario = generar_escenario_base(payload)
    optimistic_scenario = generar_escenario_optimista(payload)
    pessimistic_scenario = generar_escenario_pesimista(payload)

    totals = AnalysisTotals(
        totalIncome=total_income,
        totalExpenses=total_expenses,
        baseBalance=base_balance,
        baseSavings=base_savings,
        fixedExpensesTotal=fixed_expenses_total,
    )

    scenarios_dict: Dict[str, Dict[str, Any]] = {
        "base": base_scenario,
        "optimistic": optimistic_scenario,
        "pessimistic": pessimistic_scenario,
    }

    # 6) Persistir ProjectionScenario
    projection_record = ProjectionScenario(
        user_profile_id=user_profile.id,
        name="Financial diagnostic",
        description="Scenarios generated from /analisis/diagnostico endpoint",
        input_payload=payload.model_dump(),
        output_projection={
            "totals": totals.model_dump(),
            "scenarios": scenarios_dict,
            "savingsGoalEvaluation": savings_eval.model_dump(),
        },
        llm_explanation=None,
        horizon_months=None,
    )

    db.add(projection_record)
    db.commit()
    db.refresh(projection_record)

    # 7) Respuesta al frontend incluyendo scenarioId
    response = AnalysisResponse(
        totals=totals,
        scenarios=scenarios_dict,
        savingsGoalEvaluation=savings_eval,
        scenarioId=projection_record.id,
    )

    return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Ejecuta la creación de tablas al iniciar la aplicación."""
    create_tables()
    yield 

app.router.lifespan_context = lifespan 


@app.get("/api/by-rut/{rut}/projection-scenarios")
def get_projection_history_by_rut(
    rut: str,
    limit: int = Query(20, ge=1, le=200),
    before_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:

    user_profile = (
        db.query(UserProfile)
        .filter(UserProfile.rut == rut)
        .first()
    )

    if not user_profile:
        raise HTTPException(
            status_code=404,
            detail=f"No existe perfil para RUT {rut}",
        )

    q = (
        db.query(ProjectionScenario)
        .filter(ProjectionScenario.user_profile_id == user_profile.id)
    )

    if before_id is not None:
        q = q.filter(ProjectionScenario.id < before_id)

    rows = (
        q.order_by(desc(ProjectionScenario.id))
        .limit(limit + 1)
        .all()
    )

    has_more = len(rows) > limit
    items = rows[:limit]
    next_cursor = items[-1].id if items else None

    return {
        "items": [
            {
                "id": ps.id,
                "date": ps.created_at.isoformat(),
                "scenario": normalize_scenario(ps, user_profile),
                "monthlySavingsGoal": extract_monthly_goal(ps, user_profile),
                "name": ps.name,
                "description": ps.description,
            }
            for ps in items
        ],
        "has_more": has_more,
        "next_cursor": next_cursor,
    }
