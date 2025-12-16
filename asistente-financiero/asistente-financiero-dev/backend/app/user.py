from sqlalchemy.orm import Session

from app.models import UserProfile, FixedExpense, FixedExpenseCategory
from app.schemas import AnalysisRequest

def get_or_create_user_profile_by_rut(
    db: Session,
    payload: AnalysisRequest,
) -> UserProfile:
    profile = (
        db.query(UserProfile)
        .filter(UserProfile.rut == payload.rut)
        .first()
    )

    # Cálculos base del perfil
    net_monthly_income = payload.monthlyIncome + payload.additionalIncome
    savings_rate_goal = (
        payload.monthlySavingsGoal / net_monthly_income
        if net_monthly_income > 0 and payload.monthlySavingsGoal > 0
        else 0.0
    )
    try:
        financial_level = int(payload.financialKnowledge)
    except ValueError:
        financial_level = 1

    if profile is None:
        # Crear perfil nuevo usando rut como user_id también (clave estable)
        profile = UserProfile(
            user_id=payload.rut,
            name=payload.name,
            rut=payload.rut,
            age=payload.age,
            occupation=payload.occupation,
            financial_knowledge=payload.financialKnowledge,
            monthly_income=payload.monthlyIncome,
            additional_income=payload.additionalIncome,
            has_debts=payload.hasDebts,
            total_debt_amount=payload.debtTotalAmount,
            monthly_debt_payment=payload.debtMonthlyPayment,
            monthly_savings_goal=payload.monthlySavingsGoal,
            projection_type=payload.projectionType,
            net_monthly_income=net_monthly_income,
            savings_rate_goal=savings_rate_goal,
            financial_education_level=financial_level,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    else:
        # Actualizar datos del perfil existente
        profile.name = payload.name
        profile.age = payload.age
        profile.occupation = payload.occupation
        profile.financial_knowledge = payload.financialKnowledge
        profile.monthly_income = payload.monthlyIncome
        profile.additional_income = payload.additionalIncome
        profile.has_debts = payload.hasDebts
        profile.total_debt_amount = payload.debtTotalAmount
        profile.monthly_debt_payment = payload.debtMonthlyPayment
        profile.monthly_savings_goal = payload.monthlySavingsGoal
        profile.projection_type = payload.projectionType
        profile.net_monthly_income = net_monthly_income
        profile.savings_rate_goal = savings_rate_goal
        profile.financial_education_level = financial_level

        db.commit()
        db.refresh(profile)

    return profile


def sync_fixed_expenses_from_payload(
    db: Session,
    user_profile: UserProfile,
    payload: AnalysisRequest,
) -> None:
    """
    Upsert de gastos fijos a partir de los campos del payload:
    housing, utilities, food, transportation, insurance, otherExpenses.
    - Si amount > 0: crea o actualiza el gasto fijo.
    - Si amount == 0: elimina el gasto fijo existente de esa categoría (si lo hubiera).
    """

    # Mapeo de campos del payload -> categoría enum + descripción
    category_amounts = [
        (FixedExpenseCategory.VIVIENDA, payload.housing, "Gasto fijo de vivienda"),
        (
            FixedExpenseCategory.SERVICIOS_BASICOS,
            payload.utilities,
            "Servicios básicos",
        ),
        (FixedExpenseCategory.ALIMENTACION, payload.food, "Alimentación"),
        (
            FixedExpenseCategory.TRANSPORTE,
            payload.transportation,
            "Transporte",
        ),
        (FixedExpenseCategory.SEGUROS, payload.insurance, "Seguros"),
        (FixedExpenseCategory.OTROS, payload.otherExpenses, "Otros gastos fijos"),
    ]

    # Traer gastos fijos actuales del perfil
    existing_expenses = {
        fe.category: fe
        for fe in db.query(FixedExpense)
        .filter(FixedExpense.user_profile_id == user_profile.id)
        .all()
    }

    for category, amount, description in category_amounts:
        existing = existing_expenses.get(category)

        if amount > 0:
            # Crear o actualizar
            if existing:
                existing.amount = amount
                existing.description = description
            else:
                new_expense = FixedExpense(
                    user_profile_id=user_profile.id,
                    category=category,
                    amount=amount,
                    description=description,
                )
                db.add(new_expense)
        else:
            # Si el monto es 0, eliminamos el gasto fijo existente
            if existing:
                db.delete(existing)

    db.commit()
