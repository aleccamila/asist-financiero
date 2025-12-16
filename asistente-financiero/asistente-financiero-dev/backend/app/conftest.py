import sys
import types

import sqlalchemy


def pytest_sessionstart(session):
    """Prepare import environment so the modules can be imported safely.

    The source files use absolute imports like `from app.models ...`.
    We create a lightweight `app` package alias and patch SQLAlchemy engine
    creation to avoid MySQL driver/network dependencies during import.
    """

    modules_dir = "/mnt/data/modules"
    if modules_dir not in sys.path:
        sys.path.insert(0, modules_dir)

    # Patch SQLAlchemy create_engine early so importing models.py doesn't require pymysql
    # and doesn't try to connect to a real database.
    if not hasattr(sqlalchemy, "_orig_create_engine"):
        sqlalchemy._orig_create_engine = sqlalchemy.create_engine

    def _safe_create_engine(url, *args, **kwargs):
        # Force a local in-memory sqlite DB for tests.
        return sqlalchemy._orig_create_engine("sqlite:///:memory:", future=True)

    sqlalchemy.create_engine = _safe_create_engine

    # Create synthetic package `app`
    app_pkg = types.ModuleType("app")
    app_pkg.__path__ = []
    sys.modules["app"] = app_pkg

    # Import leaf modules and register them as app.* BEFORE importing modules that depend on them.
    import schemas as _schemas
    sys.modules["app.schemas"] = _schemas
    app_pkg.schemas = _schemas

    from . import models as _models
    sys.modules["app.models"] = _models
    app_pkg.models = _models

    from . import prompt_llm as _prompt_llm
    sys.modules["app.prompt_llm"] = _prompt_llm
    app_pkg.prompt_llm = _prompt_llm

    from . import scenarios as _scenarios
    sys.modules["app.scenarios"] = _scenarios
    app_pkg.scenarios = _scenarios

    from . import  user as _user
    sys.modules["app.user"] = _user
    app_pkg.user = _user


class FakeAsyncResponse:
    def __init__(self, payload):
        self._payload = payload

    def json(self):
        return self._payload


class FakeAsyncClient:
    """Minimal async context manager compatible with httpx.AsyncClient."""

    def __init__(self, payload=None, raise_on_post=False, *args, **kwargs):
        self._payload = payload or {"response": "ok"}
        self._raise_on_post = raise_on_post

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, url, json=None):
        if self._raise_on_post:
            raise RuntimeError("network down")
        return FakeAsyncResponse(self._payload)
