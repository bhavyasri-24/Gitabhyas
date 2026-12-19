"""Unit tests for session login / refresh (repos + fakeredis mocked)."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from unittest.mock import MagicMock

import pytest

from app.core.exceptions import LoginFailedError
from app.core.security import hash_password
from app.db.models.user import User
from app.repositories import session_repo, user_repo
from app.services import session_service

PHONE = "+919876543210"
DEVICE = "device-12345678"
PASSWORD = "password12"


def _user_with_password() -> User:
    return User(
        id=uuid.uuid4(),
        phone=PHONE,
        phone_verified_at=datetime.now(UTC),
        password_hash=hash_password(PASSWORD),
        password_set_at=datetime.now(UTC),
    )


def test_login_success(monkeypatch, fake_redis) -> None:
    db = MagicMock()
    user = _user_with_password()
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: user)
    monkeypatch.setattr(session_repo, "revoke_all_for_user", lambda _db, _uid: None)
    monkeypatch.setattr(session_repo, "create_session", lambda *a, **k: MagicMock(id=uuid.uuid4()))

    access, refresh, _sid = session_service.login(
        db,
        raw_phone=PHONE,
        password=PASSWORD,
        device_id=DEVICE,
        ip="127.0.0.1",
        user_agent="test",
    )
    assert access
    assert refresh
    db.commit.assert_called()


def test_login_wrong_password(monkeypatch, fake_redis) -> None:
    db = MagicMock()
    user = _user_with_password()
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: user)

    with pytest.raises(LoginFailedError):
        session_service.login(
            db,
            raw_phone=PHONE,
            password="wrong-password",
            device_id=DEVICE,
            ip="127.0.0.1",
            user_agent=None,
        )