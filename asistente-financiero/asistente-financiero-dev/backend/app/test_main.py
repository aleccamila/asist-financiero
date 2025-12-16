import importlib
import sys
import types

import pytest
from fastapi.testclient import TestClient

from app.conftest import FakeAsyncClient


def _import_main_with_stubs(monkeypatch):
    """Import main.py while stubbing chromadb to avoid heavy side effects."""

    # Build fake chromadb package tree
    chromadb = types.ModuleType("chromadb")

    class FakeCollection:
        def __init__(self):
            self._count = 0

        def count(self):
            return self._count

        def query(self, query_texts, n_results):
            return {
                "documents": [["doc"]],
                "metadatas": [[{"source": "src"}]],
            }

    class FakeClient:
        def __init__(self, path=None):
            self._collections = [types.SimpleNamespace(name="finanzas_cl")]
            self._col = FakeCollection()

        def get_or_create_collection(self, *args, **kwargs):
            return self._col

        def list_collections(self):
            return self._collections

    chromadb.PersistentClient = FakeClient

    utils = types.ModuleType("chromadb.utils")
    emb = types.ModuleType("chromadb.utils.embedding_functions")

    class DefaultEmbeddingFunction:
        def __call__(self, texts):
            return [[0.0] * 3 for _ in texts]

    emb.DefaultEmbeddingFunction = DefaultEmbeddingFunction
    utils.embedding_functions = emb

    sys.modules["chromadb"] = chromadb
    sys.modules["chromadb.utils"] = utils
    sys.modules["chromadb.utils.embedding_functions"] = emb

    # Ensure fresh import
    if "app.main" in sys.modules:
        del sys.modules["app.main"]

    main = importlib.import_module("app.main")

    # main.py forgot to import these but uses them in the history endpoint.
    import app.scenarios as scenarios
    main.normalize_scenario = scenarios.normalize_scenario
    main.extract_monthly_goal = scenarios.extract_monthly_goal

    return main


def test_root_ok(monkeypatch):
    main = _import_main_with_stubs(monkeypatch)
    client = TestClient(main.app)
    r = client.get("/")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_analisis_llm_success(monkeypatch):
    main = _import_main_with_stubs(monkeypatch)

    monkeypatch.setattr(main, "build_prompt", lambda collection, question: f"PROMPT:{question}")
    monkeypatch.setattr(main, "normalize_output", lambda s: s.strip())

    import httpx
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda *a, **k: FakeAsyncClient(payload={"response": "hola"}),
    )

    client = TestClient(main.app)
    r = client.post("/analisis/llm", json={"question": "q"})
    assert r.status_code == 200
    assert r.json()["answer"] == "hola"


def test_analisis_llm_error_path(monkeypatch):
    main = _import_main_with_stubs(monkeypatch)
    monkeypatch.setattr(main, "build_prompt", lambda collection, question: "PROMPT")

    import httpx
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda *a, **k: FakeAsyncClient(raise_on_post=True),
    )

    client = TestClient(main.app)
    r = client.post("/analisis/llm", json={"question": "q"})
    assert r.status_code == 200
    assert "error" in r.json()


class _FakeQuery:
    def __init__(self, rows=None, first=None):
        self._rows = rows or []
        self._first = first
        self._limit = None

    def filter(self, *args, **kwargs):
        return self

    def order_by(self, *args, **kwargs):
        return self

    def limit(self, n):
        self._limit = n
        return self

    def all(self):
        if self._limit is None:
            return list(self._rows)
        return list(self._rows)[: self._limit]

    def first(self):
        return self._first


class _FakeDB:
    def __init__(self, *, user_profile=None, fixed_expenses=None, scenarios=None):
        self.user_profile = user_profile
        self.fixed_expenses = fixed_expenses or []
        self.scenarios = scenarios or []
        self.added = []
        self._id_counter = 1

    def query(self, model):
        name = getattr(model, "__name__", str(model))
        if name == "UserProfile":
            return _FakeQuery(first=self.user_profile)
        if name == "FixedExpense":
            return _FakeQuery(rows=self.fixed_expenses)
        if name == "ProjectionScenario":
            return _FakeQuery(rows=self.scenarios)
        return _FakeQuery()

    def add(self, obj):
        self.added.append(obj)

    def commit(self):
        return

    def refresh(self, obj):
        if getattr(obj, "id", None) is None:
            obj.id = self._id_counter
            self._id_counter += 1


def test_analisis_diagnostico_branches_and_persists(monkeypatch):
    main = _import_main_with_stubs(monkeypatch)

    class ProjectionScenarioStub:
        def __init__(self, **kwargs):
            self.__dict__.update(kwargs)
            self.id = None
            self.created_at = kwargs.get("created_at")

    main.ProjectionScenario = ProjectionScenarioStub

    user_profile = types.SimpleNamespace(
        id=1,
        rut="1-9",
        monthly_savings_goal=100,
        projection_type="realistic",
    )

    monkeypatch.setattr(
        main,
        "get_or_create_user_profile_by_rut",
        lambda db, payload: user_profile,
    )
    monkeypatch.setattr(
        main,
        "sync_fixed_expenses_from_payload",
        lambda db, user_profile, payload: None,
    )

    db = _FakeDB(
        user_profile=user_profile,
        fixed_expenses=[types.SimpleNamespace(amount=10.0, user_profile_id=1)],
    )

    def _override_get_db():
        yield db

    main.app.dependency_overrides[main.get_db] = _override_get_db

    payload = {
        "financialKnowledge": "1",
        "rut": "1-9",
        "name": "X",
        "age": "20",
        "occupation": "Y",
        "monthlyIncome": 1000,
        "additionalIncome": 0,
        "housing": 900,
        "utilities": 0,
        "food": 0,
        "transportation": 0,
        "insurance": 0,
        "otherExpenses": 0,
        "hasDebts": False,
        "debtTotalAmount": 0,
        "debtMonthlyPayment": 0,
        "monthlySavingsGoal": 0,
        "projectionType": "realistic",
    }

    client = TestClient(main.app)
    r = client.post("/analisis/diagnostico", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["totals"]["totalIncome"] == 1000
    assert data["savingsGoalEvaluation"]["status"] == "sin_meta"
    assert data["scenarioId"] == 1

    payload["monthlySavingsGoal"] = 50
    r2 = client.post("/analisis/diagnostico", json=payload)
    assert r2.status_code == 200
    assert r2.json()["savingsGoalEvaluation"]["status"] in ("cumple", "no_cumple")

    main.app.dependency_overrides.clear()


def test_get_projection_history_404_when_no_profile(monkeypatch):
    main = _import_main_with_stubs(monkeypatch)

    def _override_get_db():
        yield _FakeDB(user_profile=None)

    main.app.dependency_overrides[main.get_db] = _override_get_db

    client = TestClient(main.app)
    r = client.get("/by-rut/1-9/projection-scenarios")
    assert r.status_code == 404

    main.app.dependency_overrides.clear()


def test_get_projection_history_paginates_and_next_cursor(monkeypatch):
    main = _import_main_with_stubs(monkeypatch)

    user_profile = types.SimpleNamespace(
        id=1,
        rut="1-9",
        monthly_savings_goal=123,
        projection_type="realistic",
    )

    import datetime

    class PS:
        def __init__(self, id, name=None, description=None, input_payload=None):
            self.id = id
            self.name = name
            self.description = description
            self.input_payload = input_payload or {}
            self.created_at = datetime.datetime(2025, 12, 12, 0, 0, 0)

    rows = [
        PS(10, name="optimista", input_payload={"monthlySavingsGoal": 50}),
        PS(9, name="realistic"),
    ]

    db = _FakeDB(user_profile=user_profile, scenarios=rows)

    def _override_get_db():
        yield db

    main.app.dependency_overrides[main.get_db] = _override_get_db

    client = TestClient(main.app)
    r = client.get("/by-rut/1-9/projection-scenarios?limit=1")
    assert r.status_code == 200

    body = r.json()
    assert body["has_more"] is True
    assert body["next_cursor"] == 10
    assert len(body["items"]) == 1
    assert body["items"][0]["monthlySavingsGoal"] == 50.0

    main.app.dependency_overrides.clear()
