from app import scenarios
from app import schemas


def _payload(**overrides):
    base = dict(
        financialKnowledge="1",
        rut="1-9",
        name="X",
        age="20",
        occupation="Y",
        monthlyIncome=1000.0,
        additionalIncome=0.0,
        housing=200.0,
        utilities=0.0,
        food=100.0,
        transportation=0.0,
        insurance=0.0,
        otherExpenses=0.0,
        hasDebts=False,
        debtTotalAmount=0.0,
        debtMonthlyPayment=0.0,
        monthlySavingsGoal=0.0,
        projectionType="realistic",
    )
    base.update(overrides)
    return schemas.AnalysisRequest(**base)


def test_generar_escenario_base_no_debts_horizon_and_monotonic_savings():
    data = _payload(hasDebts=False)
    pts = scenarios.generar_escenario_base(data)
    assert len(pts) == scenarios.HORIZONTE_MESES + 1
    # Savings increases by base_savings each month
    assert pts[0]["month"] == 0
    assert pts[1]["ahorro"] >= pts[0]["ahorro"]
    assert all(p["deuda"] == 0 for p in pts)


def test_generar_escenario_base_with_debts_reduces_debt_to_zero():
    data = _payload(hasDebts=True, debtTotalAmount=500.0, debtMonthlyPayment=50.0)
    pts = scenarios.generar_escenario_base(data)
    # debt should not go below 0
    assert all(p["deuda"] >= 0 for p in pts)
    assert pts[-1]["deuda"] == 0


def test_generar_escenario_optimista_increases_savings_and_pays_more_debt():
    data = _payload(
        hasDebts=True,
        debtTotalAmount=115.0,
        debtMonthlyPayment=100.0,
        monthlyIncome=1000.0,
        housing=0.0,
        food=0.0,
        otherExpenses=0.0,
        utilities=0.0,
        transportation=0.0,
        insurance=0.0,
    )
    base_pts = scenarios.generar_escenario_base(data)
    opt_pts = scenarios.generar_escenario_optimista(data)
    # optimistic savings should be >= base savings at some point
    assert opt_pts[1]["ahorro"] >= base_pts[1]["ahorro"]
    # debt payment is 15% higher, so debt should reach 0 by month 2 here
    assert opt_pts[2]["deuda"] == 0


def test_generar_escenario_pesimista_never_negative_savings():
    # Expenses exceed income -> savings should floor at 0 and remain 0
    data = _payload(monthlyIncome=100.0, housing=200.0)
    pts = scenarios.generar_escenario_pesimista(data)
    assert pts[1]["ahorro"] == 0
    assert all(p["ahorro"] >= 0 for p in pts)


def test_normalize_scenario_uses_input_payload_then_profile_then_name():
    ps = type("PS", (), {"input_payload": {"projectionType": "Optimista"}, "name": None})()
    up = type("UP", (), {"projection_type": None})()
    assert scenarios.normalize_scenario(ps, up) == "optimistic"

    ps2 = type("PS", (), {"input_payload": {}, "name": None})()
    up2 = type("UP", (), {"projection_type": "pesimista"})()
    assert scenarios.normalize_scenario(ps2, up2) == "pessimistic"

    ps3 = type("PS", (), {"input_payload": {}, "name": "realistic",})()
    up3 = type("UP", (), {"projection_type": None})()
    assert scenarios.normalize_scenario(ps3, up3) == "realistic"


def test_extract_monthly_goal_prefers_payload_then_profile_then_zero():
    ps = type("PS", (), {"input_payload": {"monthlySavingsGoal": 123}})()
    up = type("UP", (), {"monthly_savings_goal": 999})()
    assert scenarios.extract_monthly_goal(ps, up) == 123.0

    ps2 = type("PS", (), {"input_payload": {}})()
    up2 = type("UP", (), {"monthly_savings_goal": 456})()
    assert scenarios.extract_monthly_goal(ps2, up2) == 456.0

    ps3 = type("PS", (), {"input_payload": None})()
    up3 = type("UP", (), {"monthly_savings_goal": None})()
    assert scenarios.extract_monthly_goal(ps3, up3) == 0.0
