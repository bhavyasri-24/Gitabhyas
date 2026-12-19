"""HTTP tests for /auth/* routes (dependencies and services patched)."""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.api import deps
from app.main import app

client = TestClient(app)
PHONE = "+919876543210"


def _override_db():
    db = MagicMock()
    yield db


def test_auth_status_needs_signup(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_otp.auth_service.resolve_auth_status",
        lambda _db, _phone: "needs_signup",
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post("/auth/status", json={"phone": PHONE})
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    assert r.json() == {"status": "needs_signup"}


def test_send_otp_disabled_when_msg91_enabled(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_otp.get_settings",
        lambda: SimpleNamespace(msg91_otp_enabled=True),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post("/auth/send-otp", json={"phone": PHONE, "purpose": "signup"})
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 400
    assert "disabled" in r.json()["detail"].lower()


def test_send_otp_success(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_otp.get_settings",
        lambda: SimpleNamespace(msg91_otp_enabled=False),
    )
    monkeypatch.setattr(
        "app.api.routes.auth_otp.auth_service.send_otp",
        lambda *a, **k: (300, 10),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post("/auth/send-otp", json={"phone": PHONE, "purpose": "signup"})
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["expires_in"] == 300
    assert body["resend_after"] == 10


def test_verify_otp_disabled_when_msg91_enabled(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_otp.get_settings",
        lambda: SimpleNamespace(msg91_otp_enabled=True),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/verify-otp",
            json={"phone": PHONE, "purpose": "signup", "code": "123456"},
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 400


def test_verify_otp_success(monkeypatch) -> None:
    uid = uuid.uuid4()
    monkeypatch.setattr(
        "app.api.routes.auth_otp.get_settings",
        lambda: SimpleNamespace(msg91_otp_enabled=False),
    )
    monkeypatch.setattr(
        "app.api.routes.auth_otp.auth_service.verify_otp",
        lambda *a, **k: (uid, "setup-token-uuid"),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/verify-otp",
            json={"phone": PHONE, "purpose": "signup", "code": "123456"},
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    body = r.json()
    assert body["setup_token"] == "setup-token-uuid"
    assert body["user_id"] == str(uid)


def test_verify_widget_otp_disabled_when_msg91_off(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_otp.get_settings",
        lambda: SimpleNamespace(msg91_otp_enabled=False),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/verify-widget-otp",
            json={
                "phone": PHONE,
                "purpose": "signup",
                "access_token": "x" * 20,
            },
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 400
    assert "disabled" in r.json()["detail"].lower()


def test_verify_widget_otp_success(monkeypatch) -> None:
    uid = uuid.uuid4()
    monkeypatch.setattr(
        "app.api.routes.auth_otp.get_settings",
        lambda: SimpleNamespace(msg91_otp_enabled=True),
    )
    monkeypatch.setattr(
        "app.api.routes.auth_otp.auth_service.verify_widget_otp",
        lambda *a, **k: (uid, "setup-from-widget"),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/verify-widget-otp",
            json={
                "phone": PHONE,
                "purpose": "signup",
                "access_token": "x" * 20,
            },
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    assert r.json()["setup_token"] == "setup-from-widget"


def test_login_returns_tokens(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_sessions.auth_service",
        MagicMock(),
    )
    monkeypatch.setattr(
        "app.api.routes.auth_sessions.session_service.login",
        lambda *a, **k: ("jwt-access", "jwt-refresh", uuid.uuid4()),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/login",
            json={
                "phone": PHONE,
                "password": "password1234",
                "device_id": "device-12345678",
            },
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    body = r.json()
    assert body["access_token"] == "jwt-access"
    assert body["refresh_token"] == "jwt-refresh"


def test_session_requires_bearer() -> None:
    r = client.get("/auth/session")
    assert r.status_code == 401


def test_session_ok_with_override() -> None:
    app.dependency_overrides[deps.get_current_user_id] = lambda: uuid.uuid4()
    try:
        r = client.get("/auth/session", headers={"Authorization": "Bearer any"})
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    assert r.json() == {"ok": True}


def test_complete_onboarding_route(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_sessions.auth_service.complete_onboarding",
        lambda *a, **k: ("acc", "ref", uuid.uuid4()),
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/complete-onboarding",
            json={
                "setup_token": str(uuid.uuid4()),
                "password": "password1234",
                "confirm_password": "password1234",
                "name": "A",
                "dob": "1990-01-01",
                "state": "AP",
                "device_id": "device-12345678",
            },
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    assert r.json()["access_token"] == "acc"


def test_reset_password_route(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.auth_sessions.auth_service.reset_password",
        lambda *a, **k: None,
    )
    app.dependency_overrides[deps.get_db] = _override_db
    try:
        r = client.post(
            "/auth/reset-password",
            json={
                "setup_token": str(uuid.uuid4()),
                "password": "password1234",
                "confirm_password": "password1234",
            },
        )
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 200
    assert r.json() == {"ok": True}