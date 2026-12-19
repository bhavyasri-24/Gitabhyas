"""Shared test fixtures (auth Redis, etc.)."""

from __future__ import annotations

from collections.abc import Generator
from typing import Any

import fakeredis
import pytest

from app.adapters import redis as redis_adapter
from app.adapters.redis import get_redis_client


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