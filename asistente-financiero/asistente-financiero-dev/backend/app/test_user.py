from app import user
from app import schemas
from app.models import FixedExpenseCategory, FixedExpense, UserProfile


def _payload(**overrides):
    base = dict(
        financialKnowledge="2",
        rut="1-9",
        name="Matias",
        age="30",
        occupation="Dev",
        monthlyIncome=1000.0,
        additionalIncome=0.0,
        housing=100.0,
        utilities=10.0,
        food=20.0,
        transportation=0.0,
        insurance=0.0,
        otherExpenses=0.0,
        hasDebts=False,
        debtTotalAmount=0.0,
        debtMonthlyPayment=0.0,
        monthlySavingsGoal=200.0,
        projectionType="realistic",
    )
    base.update(overrides)
    return schemas.AnalysisRequest(**base)


class _Query:
    def __init__(self, model, db):
        self.model = model
        self.db = db
        self._rut = None
        self._user_profile_id = None

    def filter(self, *criteria):
        # Very small parser: detect rut comparisons by checking string repr.
        s = " ".join(str(c) for c in criteria)
        if "user_profile.rut" in s or ".rut" in s:
            self._rut = self.db._rut_filter
        if "fixed_expenses.user_profile_id" in s or "user_profile_id" in s:
            self._user_profile_id = self.db._user_profile_id_filter
        return self

    def first(self):
        if self.model is UserProfile:
            return self.db._profiles_by_rut.get(self.db._rut_filter)
        return None

    def all(self):
        if self.model is FixedExpense:
            return [
                fe for fe in self.db._fixed_expenses
                if fe.user_profile_id == self.db._user_profile_id_filter
            ]
        return []


class FakeDB:
    def __init__(self):
        self._profiles_by_rut = {}
        self._fixed_expenses = []
        self._rut_filter = None
        self._user_profile_id_filter = None
        self.added = []
        self.deleted = []
        self.commits = 0

    def query(self, model):
        return _Query(model, self)

    def add(self, obj):
        self.added.append(obj)
        if isinstance(obj, UserProfile):
            # Simulate persisted profile id
            obj.id = obj.id or 1
            self._profiles_by_rut[obj.rut] = obj
        if isinstance(obj, FixedExpense):
            self._fixed_expenses.append(obj)

    def delete(self, obj):
        self.deleted.append(obj)
        if obj in self._fixed_expenses:
            self._fixed_expenses.remove(obj)

    def commit(self):
        self.commits += 1

    def refresh(self, obj):
        # no-op
        return


def test_get_or_create_user_profile_creates_when_missing_and_parses_financial_level():
    db = FakeDB()
    # Emulate filter value capture
    db._rut_filter = "1-9"

    payload = _payload(financialKnowledge="3")
    profile = user.get_or_create_user_profile_by_rut(db, payload)

    assert profile.rut == "1-9"
    assert profile.user_id == "1-9"
    assert profile.financial_education_level == 3
    # savings_rate_goal = 200 / 1000 = 0.2
    assert abs(profile.savings_rate_goal - 0.2) < 1e-9
    assert db.commits >= 1


def test_get_or_create_user_profile_updates_when_exists_and_handles_bad_financial_level():
    db = FakeDB()
    existing = UserProfile(
        id=1,
        user_id="1-9",
        name="Old",
        rut="1-9",
        age="20",
        occupation="Old",
        financial_knowledge="1",
        monthly_income=0,
        additional_income=0,
        has_debts=0,
        total_debt_amount=0,
        monthly_debt_payment=0,
        monthly_savings_goal=0,
        projection_type="realistic",
        net_monthly_income=0,
        savings_rate_goal=0,
        financial_education_level=1,
    )
    db._profiles_by_rut["1-9"] = existing
    db._rut_filter = "1-9"

    payload = _payload(name="New", financialKnowledge="no-num")
    profile = user.get_or_create_user_profile_by_rut(db, payload)

    assert profile is existing
    assert profile.name == "New"
    assert profile.financial_education_level == 1  # fallback


def test_sync_fixed_expenses_creates_updates_and_deletes():
    db = FakeDB()
    up = UserProfile(
        id=10,
        user_id="1-9",
        name="X",
        rut="1-9",
        age="30",
        occupation="Dev",
        financial_knowledge="2",
        monthly_income=1000,
        additional_income=0,
        has_debts=0,
        total_debt_amount=0,
        monthly_debt_payment=0,
        monthly_savings_goal=200,
        projection_type="realistic",
        net_monthly_income=1000,
        savings_rate_goal=0.2,
        financial_education_level=2,
    )

    # Start with one existing expense to be updated and one to be deleted.
    existing_update = FixedExpense(
        user_profile_id=10,
        category=FixedExpenseCategory.VIVIENDA,
        amount=50,
        description="old",
    )
    existing_delete = FixedExpense(
        user_profile_id=10,
        category=FixedExpenseCategory.SEGUROS,
        amount=10,
        description="old",
    )
    db._fixed_expenses.extend([existing_update, existing_delete])
    db._user_profile_id_filter = 10

    payload = _payload(
        housing=100.0,  # update
        utilities=20.0,  # create
        food=0.0,  # none
        transportation=0.0,
        insurance=0.0,  # delete existing seguros
        otherExpenses=5.0,  # create
    )

    user.sync_fixed_expenses_from_payload(db, up, payload)

    # Updated
    assert existing_update.amount == 100.0
    assert "vivienda" in existing_update.description.lower()

    # Deleted
    assert existing_delete in db.deleted

    # Created utilities + otros
    created_cats = {fe.category for fe in db._fixed_expenses if fe.user_profile_id == 10}
    assert FixedExpenseCategory.SERVICIOS_BASICOS in created_cats
    assert FixedExpenseCategory.OTROS in created_cats
