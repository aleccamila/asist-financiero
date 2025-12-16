from app.schemas import AnalysisRequest
from app.models import ProjectionScenario, UserProfile


HORIZONTE_MESES = 36

def generar_escenario_base(data: AnalysisRequest):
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


def generar_escenario_optimista(data: AnalysisRequest):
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


def generar_escenario_pesimista(data: AnalysisRequest):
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

def normalize_scenario(ps: ProjectionScenario, up: UserProfile) -> str:
    ip = ps.input_payload or {}

    key = (
        ip.get("projectionType")
        or up.projection_type
        or ps.name
        or "realistic"
    )

    key = str(key).lower()

    if "optim" in key:
        return "optimistic"
    if "pesim" in key or "pess" in key:
        return "pessimistic"
    return "realistic"


def extract_monthly_goal(ps: ProjectionScenario, up: UserProfile) -> float:
    ip = ps.input_payload or {}
    val = ip.get("monthlySavingsGoal")
    if val is None:
        val = up.monthly_savings_goal
    return float(val or 0)