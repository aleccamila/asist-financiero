# app/models.py
from pydantic import BaseModel

class WizardData(BaseModel):
    # Perfil básico
    financialKnowledge: str
    rut: str
    name: str
    age: str
    occupation: str

    # Ingresos
    monthlyIncome: float
    additionalIncome: float

    # Gastos
    housing: float
    utilities: float
    food: float
    transportation: float
    insurance: float
    otherExpenses: float

    # Deudas
    hasDebts: bool
    debtTotalAmount: float
    debtMonthlyPayment: float

    # Meta de ahorro
    monthlySavingsGoal: float

    # Tipo de proyección (puede que no lo uses aún, pero es bueno tenerlo)
    projectionType: str

# El modelo de Pydantic asegura que los datos que llegan del frontend sean válidos.