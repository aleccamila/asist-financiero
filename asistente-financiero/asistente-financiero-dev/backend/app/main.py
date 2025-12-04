from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import os
# Cliente persistente (API nueva de Chroma)
import chromadb
from chromadb.utils import embedding_functions

# 🔑 NUEVA IMPORTACIÓN: Router de Análisis/Cálculos


from app.models import WizardData
#from app.scenarios import *
#from app.evaluar import *

# ======================
# CONFIGURACIÓN GENERAL
# ======================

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

app = FastAPI()

# Permitir conexión desde frontend o pruebas locales
app.add_middleware(
    CORSMiddleware,
    # Mantengo el origen "*" que ya tenías, aunque es recomendable especificar la URL del frontend.
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ======================
# SCHEMA DE REQUEST (Solo para el LLM)
# ======================

class Prompt(BaseModel):
    question: str


# ======================
# RETRIEVAL (RAG) & PROMPT BUILD
# (El resto del código se mantiene igual)
# ======================

def recuperar_contexto(question: str, k: int = 4) -> str:
    """
    Recupera los k chunks más similares desde la colección Chroma.
    """
    try:
        result = collection.query(
            query_texts=[question],
            n_results=k
        )
    except Exception as e:
        print("❌ Error en consulta Chroma:", e)
        return ""

    docs = result.get("documents", [[]])[0]
    metas = result.get("metadatas", [[]])[0]

    contexto = ""
    for doc, meta in zip(docs, metas):
        src = meta.get("source", "desconocido")
        contexto += f"[Fuente: {src}]\n{doc}\n\n"

    return contexto


SYSTEM_PROMPT = """
Eres un asistente financiero educativo especializado en Chile.
... (resto de las reglas)
"""

def build_prompt(question: str) -> str:
    """
    Construye el prompt completo para el modelo.
    """
    contexto = recuperar_contexto(question)

    return f"""{SYSTEM_PROMPT}

### CONTEXTO DE REFERENCIA:
\"\"\"
{contexto}
\"\"\"

### PREGUNTA DEL USUARIO:
{question}

### INSTRUCCIONES DE RESPUESTA:
1. Inicia con un diagnóstico breve (2–3 frases).
2. Entrega recomendaciones numeradas.
3. Incluye advertencias solo si corresponde.
4. Mantén la respuesta enfocada en educación financiera chilena.
"""


# ======================
# ENDPOINT LLM PRINCIPAL
# ======================

@app.post("/analisis/llm")
async def analisis_llm(body: Prompt):
    """
    Endpoint que usa RAG + LLM instruct desde Ollama.
    """
    prompt = build_prompt(body.question)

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
    except Exception as e:
        return {"error": f"Error llamando a Ollama: {str(e)}"}

    return {"answer": answer}


# ======================
# REGISTRO DE ROUTERS
# ======================

# 🔑 REGISTRO DEL NUEVO ROUTER DE CÁLCULOS
# Esto mapea la ruta /analisis/diagnostico definida en app/routers/analisis.py

# ======================
# HEALTHCHECKS Y DEBUG
# ======================

@app.get("/")
def root():
    return {"status": "ok", "msg": "Asistente financiero funcionando."}

@app.get("/debug/rag")
def debug_rag(question: str):
    contexto = recuperar_contexto(question)
    return {"contexto_usado": contexto}

@app.get("/debug/rag/info")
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
    

class AnalisisRequest(BaseModel):
    financialKnowledge: str
    rut: str
    name: str
    age: str
    occupation: str

    monthlyIncome: float
    additionalIncome: float

    housing: float
    utilities: float
    food: float
    transportation: float
    insurance: float
    otherExpenses: float

    hasDebts: bool
    debtTotalAmount: float
    debtMonthlyPayment: float

    monthlySavingsGoal: float
    projectionType: str


# ====== GENERADORES DE ESCENARIOS ======

HORIZONTE_MESES = 36

def generar_escenario_base(data: AnalisisRequest):
    total_income = data.monthlyIncome + data.additionalIncome
    total_expenses = (
        data.housing
        + data.utilities
        + data.food
        + data.transportation
        + data.insurance
        + data.otherExpenses
        + (data.debtMonthlyPayment if data.hasDebts else 0)
    )
    base_savings = max(0, total_income - total_expenses)

    puntos = []
    ahorro_acumulado = 0.0
    deuda_restante = data.debtTotalAmount

    for mes in range(HORIZONTE_MESES + 1):
        ahorro_acumulado += base_savings
        if data.hasDebts and deuda_restante > 0:
            deuda_restante = max(0, deuda_restante - data.debtMonthlyPayment)

        puntos.append(
            {
                "month": mes,
                "ahorro": round(ahorro_acumulado, 2),
                "deuda": round(deuda_restante if data.hasDebts else 0, 2),
            }
        )
    return puntos


def generar_escenario_optimista(data: AnalisisRequest):
    # mismos factores que tenías en el front
    income_increase = 0.10
    expense_reduction = 0.10

    total_income = data.monthlyIncome + data.additionalIncome
    variable_expenses = data.food + data.transportation + data.otherExpenses
    fixed_expenses = data.housing + data.utilities + data.insurance + (
        data.debtMonthlyPayment if data.hasDebts else 0
    )

    optimistic_income = total_income * (1 + income_increase)
    optimistic_variable_expenses = variable_expenses * (1 - expense_reduction)
    optimistic_total_expenses = fixed_expenses + optimistic_variable_expenses
    optimistic_savings = max(0, optimistic_income - optimistic_total_expenses)

    # pago de deuda 15% mayor
    optimistic_debt_payment = data.debtMonthlyPayment * 1.15 if data.hasDebts else 0

    puntos = []
    ahorro_acumulado = 0.0
    deuda_restante = data.debtTotalAmount

    for mes in range(HORIZONTE_MESES + 1):
        ahorro_acumulado += optimistic_savings
        if data.hasDebts and deuda_restante > 0:
            deuda_restante = max(0, deuda_restante - optimistic_debt_payment)

        puntos.append(
            {
                "month": mes,
                "ahorro": round(ahorro_acumulado, 2),
                "deuda": round(deuda_restante if data.hasDebts else 0, 2),
            }
        )
    return puntos


def generar_escenario_pesimista(data: AnalisisRequest):
    expense_increase = 0.15

    total_income = data.monthlyIncome + data.additionalIncome
    total_expenses = (
        data.housing
        + data.utilities
        + data.food
        + data.transportation
        + data.insurance
        + data.otherExpenses
        + (data.debtMonthlyPayment if data.hasDebts else 0)
    )

    pessimistic_expenses = total_expenses * (1 + expense_increase)
    pessimistic_savings = max(0, total_income - pessimistic_expenses)

    puntos = []
    ahorro_acumulado = 0.0
    deuda_restante = data.debtTotalAmount

    for mes in range(HORIZONTE_MESES + 1):
      ahorro_acumulado += pessimistic_savings
      if data.hasDebts and deuda_restante > 0:
          deuda_restante = max(0, deuda_restante - data.debtMonthlyPayment)

      puntos.append(
          {
              "month": mes,
              "ahorro": round(max(0, ahorro_acumulado), 2),
              "deuda": round(deuda_restante if data.hasDebts else 0, 2),
          }
      )
    return puntos


# ====== ENDPOINT PRINCIPAL /analisis/diagnostico ======

@app.post("/analisis/diagnostico")
def analisis_diagnostico(payload: AnalisisRequest):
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

    # Evaluación de meta de ahorro
    if payload.monthlySavingsGoal <= 0:
        savings_eval = {
            "status": "sin_meta",
            "message": "No definiste una meta de ahorro mensual. Te recomendaré una en base a tu capacidad actual.",
        }
    elif base_savings >= payload.monthlySavingsGoal:
        savings_eval = {
            "status": "cumple",
            "message": "Con tu situación actual puedes cumplir tu meta de ahorro mensual.",
        }
    else:
        savings_eval = {
            "status": "no_cumple",
            "message": "Tu meta de ahorro es mayor a tu capacidad actual. Revisa gastos o ajusta la meta.",
        }

    # 🔹 AQUÍ se generan los escenarios que antes venían vacíos
    base_scenario = generar_escenario_base(payload)
    optimistic_scenario = generar_escenario_optimista(payload)
    pessimistic_scenario = generar_escenario_pesimista(payload)

    return {
        "totals": {
            "totalIncome": total_income,
            "totalExpenses": total_expenses,
            "baseBalance": base_balance,
            "baseSavings": base_savings,
        },
        "scenarios": {
            "base": base_scenario,
            "optimistic": optimistic_scenario,
            "pessimistic": pessimistic_scenario,
        },
        "savingsGoalEvaluation": savings_eval,
    }
