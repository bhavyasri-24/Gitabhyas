"""Shared test fixtures (auth Redis, etc.)."""

from __future__ import annotations

from collections.abc import Generator
from typing import Any

import fakeredis
import pytest

from app.adapters import redis as redis_adapter
from app.adapters.redis import get_redis_client
from app.api import deps
from app.main import app


@pytest.fixture
def fake_redis(monkeypatch: pytest.MonkeyPatch) -> Generator[fakeredis.FakeRedis, None, None]:
    get_redis_client.cache_clear()
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr(redis_adapter, "get_redis_client", lambda: fake)
    yield fake
    get_redis_client.cache_clear()


@pytest.fixture
def mock_db() -> Any:
    from unittest.mock import MagicMock

    db = MagicMock()
    db.commit = MagicMock()
    db.refresh = MagicMock()
    db.flush = MagicMock()
    return db


def _override_get_db() -> Generator[Any, None, None]:
    from unittest.mock import MagicMock

    db = MagicMock()
    yield db


@pytest.fixture(autouse=True)
def _provide_mock_db_for_routes() -> Generator[None, None, None]:
    """CI has no DATABASE_URL; HTTP tests must not open a real Postgres session."""
    app.dependency_overrides[deps.get_db] = _override_get_db
    yield
    app.dependency_overrides.pop(deps.get_db, None)