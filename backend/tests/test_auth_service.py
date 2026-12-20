"""Unit tests for app.services.auth_service (repos mocked; fakeredis for OTP/setup)."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from unittest.mock import MagicMock

import pytest

from app.adapters import redis as redis_adapter
from app.core.exceptions import AuthError, OtpInvalidError, SetupTokenInvalidError
from app.core.security import hash_password
from app.db.models.user import User
from app.repositories import subscription_repo, user_repo
from app.services import auth_service


PHONE = "+919876543210"


def _user(
    *,
    verified: bool = False,
    password_set: bool = False,
) -> User:
    return User(
        id=uuid.uuid4(),
        phone=PHONE,
        phone_verified_at=datetime.now(UTC) if verified else None,
        password_hash=hash_password("password1") if password_set else None,
        password_set_at=datetime.now(UTC) if password_set else None,
    )


def test_resolve_auth_status_needs_signup(monkeypatch) -> None:
    db = MagicMock()
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: None)
    assert auth_service.resolve_auth_status(db, PHONE) == "needs_signup"


def test_resolve_auth_status_needs_onboarding(monkeypatch) -> None:
    db = MagicMock()
    u = _user(verified=True, password_set=False)
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: u)
    assert auth_service.resolve_auth_status(db, PHONE) == "needs_onboarding"


def test_resolve_auth_status_needs_login(monkeypatch) -> None:
    db = MagicMock()
    u = _user(verified=True, password_set=True)
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: u)
    assert auth_service.resolve_auth_status(db, PHONE) == "needs_login"


def test_send_otp_signup_rejects_existing_account(monkeypatch, fake_redis, mock_db) -> None:
    u = _user(verified=True, password_set=True)
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: u)
    with pytest.raises(AuthError, match="Account exists"):
        auth_service.send_otp(mock_db, raw_phone=PHONE, purpose="signup", ip="127.0.0.1")


def test_send_otp_reset_requires_verified_user(monkeypatch, fake_redis, mock_db) -> None:
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: None)
    with pytest.raises(AuthError, match="No verified account"):
        auth_service.send_otp(mock_db, raw_phone=PHONE, purpose="reset", ip="127.0.0.1")


def test_send_otp_and_verify_roundtrip(monkeypatch, fake_redis, mock_db) -> None:
    captured: dict[str, str] = {}

    def capture_sms(*, phone: str, code: str, purpose: str) -> None:
        captured["code"] = code

    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: None)
    monkeypatch.setattr(user_repo, "create_user", lambda _db, phone: _user())
    monkeypatch.setattr(user_repo, "mark_phone_verified", lambda _db, user: None)
    monkeypatch.setattr(
        subscription_repo,
        "has_active_free_subscription",
        lambda _db, _uid: False,
    )
    monkeypatch.setattr(subscription_repo, "create_free_subscription", lambda _db, _uid: None)
    monkeypatch.setattr("app.services.auth_service.send_otp_sms", capture_sms)
    monkeypatch.setattr(
        "app.config.get_settings",
        lambda: type(
            "S",
            (),
            {
                "otp_ttl_seconds": 300,
                "otp_resend_cooldown_seconds": 10,
                "msg91_otp_enabled": False,
            },
        )(),
    )

    expires, resend_after = auth_service.send_otp(
        mock_db, raw_phone=PHONE, purpose="signup", ip="127.0.0.1"
    )
    assert expires == 300
    assert resend_after == 10
    assert "code" in captured

    user_id, setup_token = auth_service.verify_otp(
        mock_db,
        raw_phone=PHONE,
        purpose="signup",
        code=captured["code"],
    )
    assert user_id is not None
    assert setup_token
    with pytest.raises(OtpInvalidError):
        auth_service.verify_otp(
            mock_db,
            raw_phone=PHONE,
            purpose="signup",
            code=captured["code"],
        )


def test_verify_otp_wrong_code(monkeypatch, fake_redis, mock_db) -> None:
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: None)
    monkeypatch.setattr("app.services.auth_service.send_otp_sms", lambda **_: None)
    auth_service.send_otp(mock_db, raw_phone=PHONE, purpose="signup", ip="127.0.0.1")
    with pytest.raises(OtpInvalidError):
        auth_service.verify_otp(mock_db, raw_phone=PHONE, purpose="signup", code="000000")


def test_verify_widget_otp_rejects_signup_when_password_set(monkeypatch, fake_redis, mock_db) -> None:
    u = _user(verified=True, password_set=True)
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: u)
    monkeypatch.setattr(
        "app.services.auth_service.msg91_widget.verify_widget_access_token",
        lambda _t: {"type": "success"},
    )
    with pytest.raises(AuthError, match="Account exists"):
        auth_service.verify_widget_otp(
            mock_db,
            raw_phone=PHONE,
            purpose="signup",
            access_token="widget-jwt",
        )


def test_verify_widget_otp_success(monkeypatch, fake_redis, mock_db) -> None:
    monkeypatch.setattr(user_repo, "get_by_phone", lambda _db, _p: None)
    monkeypatch.setattr(user_repo, "create_user", lambda _db, phone: _user())
    monkeypatch.setattr(user_repo, "mark_phone_verified", lambda _db, user: None)
    monkeypatch.setattr(
        subscription_repo,
        "has_active_free_subscription",
        lambda _db, _uid: False,
    )
    monkeypatch.setattr(subscription_repo, "create_free_subscription", lambda _db, _uid: None)
    monkeypatch.setattr(
        "app.services.auth_service.msg91_widget.verify_widget_access_token",
        lambda _t: {"type": "success"},
    )

    user_id, setup_token = auth_service.verify_widget_otp(
        mock_db,
        raw_phone=PHONE,
        purpose="signup",
        access_token="widget-jwt",
    )
    assert user_id
    assert setup_token


def test_complete_onboarding_consumes_setup_token(monkeypatch, fake_redis, mock_db) -> None:
    uid = uuid.uuid4()
    token = redis_adapter.create_setup_token(user_id=uid, purpose="signup")
    user = _user(verified=True)
    user.id = uid

    monkeypatch.setattr(user_repo, "get_by_id", lambda _db, user_id: user if user_id == uid else None)
    monkeypatch.setattr(user_repo, "set_password", lambda _db, u, ph: None)
    monkeypatch.setattr(user_repo, "merge_profile_metadata", lambda _db, u, p: None)
    monkeypatch.setattr(
        "app.services.session_service.start_session",
        lambda *a, **k: ("access", "refresh", uuid.uuid4()),
    )

    access, refresh, _ = auth_service.complete_onboarding(
        mock_db,
        setup_token=token,
        password="password12",
        confirm_password="password12",
        name="Test",
        dob="2000-01-01",
        state="AP",
        device_id="device-12345678",
        ip=None,
        user_agent=None,
    )
    assert access == "access"
    assert refresh == "refresh"
    assert redis_adapter.consume_setup_token(token) is None


def test_complete_onboarding_rejects_reset_token(monkeypatch, fake_redis, mock_db) -> None:
    uid = uuid.uuid4()
    token = redis_adapter.create_setup_token(user_id=uid, purpose="reset")
    with pytest.raises(AuthError, match="Invalid setup token"):
        auth_service.complete_onboarding(
            mock_db,
            setup_token=token,
            password="password12",
            confirm_password="password12",
            name="Test",
            dob="2000-01-01",
            state="AP",
            device_id="device-12345678",
            ip=None,
            user_agent=None,
        )


def test_reset_password_success(monkeypatch, fake_redis, mock_db) -> None:
    uid = uuid.uuid4()
    token = redis_adapter.create_setup_token(user_id=uid, purpose="reset")
    user = _user(verified=True, password_set=True)
    user.id = uid
    monkeypatch.setattr(user_repo, "get_by_id", lambda _db, user_id: user if user_id == uid else None)
    monkeypatch.setattr(user_repo, "set_password", lambda _db, u, ph: None)
    monkeypatch.setattr("app.repositories.session_repo.revoke_all_for_user", lambda _db, _uid: None)

    auth_service.reset_password(
        mock_db,
        setup_token=token,
        password="newpass123",
        confirm_password="newpass123",
    )
    assert redis_adapter.consume_setup_token(token) is None


def test_setup_token_invalid(monkeypatch, fake_redis, mock_db) -> None:
    with pytest.raises(SetupTokenInvalidError):
        auth_service.complete_onboarding(
            mock_db,
            setup_token=str(uuid.uuid4()),
            password="password12",
            confirm_password="password12",
            name="Test",
            dob="2000-01-01",
            state="AP",
            device_id="device-12345678",
            ip=None,
            user_agent=None,
        )