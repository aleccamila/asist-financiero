from datetime import datetime
from typing import Any, Optional, Dict, List
from pydantic import BaseModel, ConfigDict, Field


class Prompt(BaseModel):
    question: str

class AnalysisRequest(BaseModel):
    # Perfil
    financialKnowledge: str
    rut: str
    name: str
    age: str
    occupation: str

    # Ingresos
    monthlyIncome: float = Field(..., ge=0)
    additionalIncome: float = Field(0, ge=0)

    # Gastos
    housing: float = Field(0, ge=0)
    utilities: float = Field(0, ge=0)
    food: float = Field(0, ge=0)
    transportation: float = Field(0, ge=0)
    insurance: float = Field(0, ge=0)
    otherExpenses: float = Field(0, ge=0)

    # Deudas
    hasDebts: bool = False
    debtTotalAmount: float = Field(0, ge=0)
    debtMonthlyPayment: float = Field(0, ge=0)

    # Meta y tipo de proyección
    monthlySavingsGoal: float = Field(0, ge=0)
    projectionType: str


class SavingsGoalEvaluation(BaseModel):
    status: str
    message: str


class AnalysisTotals(BaseModel):
    totalIncome: float
    totalExpenses: float
    baseBalance: float
    baseSavings: float
    fixedExpensesTotal: float | None = None


class AnalysisResponse(BaseModel):
    totals: AnalysisTotals
    scenarios: Dict[str, List[Dict[str, Any]]]
    savingsGoalEvaluation: SavingsGoalEvaluation
    scenarioId: int

    model_config = ConfigDict(from_attributes=True)

# ----------------------------------------------------------------------------------
# MODELOS PYDANTIC PARA VALIDACIÓN DE API
# ----------------------------------------------------------------------------------

class PerfilUsuario(BaseModel):
    """
    Modelo Pydantic de Entrada (Input). 
    Se extiende para incluir campos de gasto solo para la VALIDACIÓN de la HU-002,
    aunque main.py solo persista los campos del PerfilUsuario.
    """
    usuario_id: str = Field(..., description="ID único para el usuario.")
    
    # --- Campos de Perfil (Guardados en DB) ---
    ingreso_mensual_neto: float = Field(..., ge=0, description="Ingreso mensual neto principal.")
    tasa_ahorro_meta: float = Field(0.0, ge=0.0, le=1.0, description="Meta de ahorro (0.0 a 1.0).")
    
    # --- Campos de Gasto para la VALIDACIÓN HU-002 (no se guardan directamente aquí) ---
    gasto_fijo_vivienda: float = Field(..., ge=0, description="Gasto fijo mensual de vivienda.")
    gasto_variable_alimentos: float = Field(..., ge=0, description="Gasto mensual estimado en alimentos.")
    # Los campos anteriores son OBLIGATORIOS (Control de Completitud HU-003) y no pueden ser negativos (HU-002)
    # ------------------------------------------------------------------------------------
    
    nombre: Optional[str] = None
    nivel_educacion_financiera: int = Field(1, ge=1, le=3)

    model_config = ConfigDict(from_attributes=True) # Uso de ConfigDict para evitar Pydantic V2 warnings

