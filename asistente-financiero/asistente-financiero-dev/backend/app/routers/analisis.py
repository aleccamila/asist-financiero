# app/routers/analisis.py
from fastapi import APIRouter
from app.models import WizardData
from app.logic import (
    calcular_totales,
    generar_escenario_base,
    generar_escenario_optimista,
    generar_escenario_pesimista,
    evaluar_meta_ahorro
)

router = APIRouter(
    prefix="/analisis", # Prefijo para que todas las rutas empiecen con /analisis
    tags=["Diagnóstico Financiero"]
)

@router.post("/diagnostico")
async def analisis_diagnostico(data: WizardData):
    """
    Recibe los datos del WizardForm y devuelve el diagnóstico completo
    (totales, escenarios y evaluación de meta).
    """
    # 1. Ejecutar toda la lógica con los datos recibidos
    totals = calcular_totales(data)
    base = generar_escenario_base(data, totals["baseSavings"])
    optimistic = generar_escenario_optimista(data, totals)
    pessimistic = generar_escenario_pesimista(data, totals)
    meta = evaluar_meta_ahorro(totals["baseSavings"], data.monthlySavingsGoal)

    # 2. Construir la respuesta final en formato JSON
    return {
        "totals": totals,
        "scenarios": {
            "base": base,
            "optimistic": optimistic,
            "pessimistic": pessimistic,
        },
        "savingsGoalEvaluation": meta,
        # Aquí podrías añadir el texto del LLM si lo integras después
    }