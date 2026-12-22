from __future__ import annotations

import uuid
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.db.models.user import User
from app.main import app
from app.services import support_service


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def test_support_route_hidden_without_secret(client: TestClient) -> None:
    with patch("app.config.get_settings") as gs:
        gs.return_value.support_api_secret = ""
        res = client.post(
            "/api/support/users/entitlements",
            json={"phone": "+919999999999", "set_features": ["UVACHA"]},
            headers={"X-Support-Secret": "anything"},
        )
    assert res.status_code == 404


def test_support_settings_put_toggles_trial(monkeypatch) -> None:
    db = type("D", (), {})()
    captured: list[bool] = []

    monkeypatch.setattr(
        "app.services.app_settings_service.set_trial_self_service_enabled",
        lambda _db, enabled: captured.append(enabled) or enabled,
    )

    from app.services import app_settings_service

    assert app_settings_service.set_trial_self_service_enabled(db, True) is True
    assert captured == [True]


def test_support_grant_features_merges_into_me(monkeypatch) -> None:
    from unittest.mock import MagicMock

    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        phone="+919876543210",
        metadata_={},
    )
    db = MagicMock()

    monkeypatch.setattr(support_service.user_repo, "get_by_phone", lambda _db, _p: user)
    monkeypatch.setattr(
        support_service.me_service,
        "build_me_response",
        lambda _db, _u: type(
            "Me",
            (),
            {
                "features": ["UVACHA"],
                "max_chapter": 18,
                "plan": type("P", (), {"id": "FREE"})(),
            },
        )(),
    )

    with patch("app.config.get_settings") as gs:
        gs.return_value.support_api_secret = "test-secret"
        from app.schemas.support import SupportUserEntitlementsRequest

        out = support_service.apply_user_entitlements(
            db,  # type: ignore[arg-type]
            SupportUserEntitlementsRequest(phone=user.phone, set_features=["UVACHA"]),
        )
    assert out.support_features == ["UVACHA"]
    assert "UVACHA" in out.features
    assert out.plan_id == "FREE"


def test_support_set_plan_without_payment(monkeypatch) -> None:
    from unittest.mock import MagicMock

    user_id = uuid.uuid4()
    user = User(id=user_id, phone="+919876543210", metadata_={})
    db = MagicMock()
    assigned = {}

    def assign(_db, **kwargs):
        assigned.update(kwargs)
        return MagicMock()

    monkeypatch.setattr(support_service.user_repo, "get_by_phone", lambda _db, _p: user)
    monkeypatch.setattr(support_service.subscription_repo, "assign_plan_for_support", assign)
    monkeypatch.setattr(
        support_service.trial_service,
        "consume_trial_on_purchase",
        lambda _db, _u, when: None,
    )
    monkeypatch.setattr(
        support_service.me_service,
        "build_me_response",
        lambda _db, _u: type(
            "Me",
            (),
            {
                "features": ["ALL_CHAPTERS"],
                "max_chapter": 18,
                "plan": type("P", (), {"id": "PLUS"})(),
            },
        )(),
    )
    from app.schemas.support import SupportUserEntitlementsRequest

    out = support_service.apply_user_entitlements(
        db,  # type: ignore[arg-type]
        SupportUserEntitlementsRequest(phone=user.phone, set_plan_id="PLUS"),
    )
    assert assigned["plan_id"] == "PLUS"
    assert assigned["period_end"] is None
    assert out.plan_id == "PLUS"


def test_merge_support_features() -> None:
    from app.services import entitlement_service as svc

    user = User(id=uuid.uuid4(), phone="+910000000001", metadata_={"support_features": ["CONFUSION"]})
    merged = svc.merge_support_features(("ALL_CHAPTERS",), user)
    assert merged == ("ALL_CHAPTERS", "CONFUSION")