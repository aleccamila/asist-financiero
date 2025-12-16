import importlib
import sys
import sqlalchemy

def test_create_tables_runs_without_error_on_sqlite(monkeypatch):
    real_create_engine = sqlalchemy.create_engine

    def _sqlite_engine(url, *a, **k):
        # Ignora el URL mysql del módulo y fuerza sqlite
        return real_create_engine("sqlite+pysqlite:///:memory:")

    monkeypatch.setattr(sqlalchemy, "create_engine", _sqlite_engine)

    if "app.models" in sys.modules:
        del sys.modules["app.models"]

    models = importlib.import_module("app.models")
    models.create_tables()
