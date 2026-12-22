"""CP5: entitlement + me_service stack (repos mocked; no Postgres required)."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.models.plan import Plan
from app.db.models.subscription import Subscription
from app.db.models.user import User
from app.main import app
from app.repositories import plan_repo, subscription_repo, user_repo
from app.repositories.subscription_repo import SUBSCRIPTION_STATUS_ACTIVE
from app.services import me_service, session_service

client = TestClient(app)
DB = MagicMock()


def _user(
    *,
    trial_ends_at: datetime | None = None,
    metadata: dict | None = None,
) -> User:
    return User(
        id=uuid.uuid4(),
        phone="+919876543210",
        display_locale="te",
        metadata_=metadata or {},
        trial_ends_at=trial_ends_at,
    )


def _plan(
    plan_id: str,
    name: str,
    *,
    max_chapter: int = 5,
    teaser: int = 0,
) -> Plan:
    return Plan(
        id=plan_id,
        name=name,
        price_inr_month=0,
        max_chapter=max_chapter,
        confusion_teaser_pct=teaser,
        active=True,
        sort_order=0,
    )


def _subscription(user_id: uuid.UUID, plan_id: str) -> Subscription:
    return Subscription(
        user_id=user_id,
        plan_id=plan_id,
        status=SUBSCRIPTION_STATUS_ACTIVE,
        current_period_start=datetime.now(UTC),
    )


def _patch_repos(
    monkeypatch,
    *,
    user: User,
    subscription: Subscription | None,
    plan: Plan,
    features_by_plan: dict[str, list[str]],
) -> None:
    monkeypatch.setattr(user_repo, "get_by_id", lambda _db, uid: user if uid == user.id else None)

    def active_sub(_db, uid):
        if subscription is None or uid != user.id:
            return None
        return subscription

    monkeypatch.setattr(subscription_repo, "get_active_for_user", active_sub)
    monkeypatch.setattr(
        plan_repo,
        "get_plan_by_id",
        lambda _db, pid: plan if pid == plan.id else None,
    )
    monkeypatch.setattr(
        plan_repo,
        "list_feature_ids_for_plan",
        lambda _db, pid: list(features_by_plan.get(pid, [])),
    )
    monkeypatch.setattr(
        "app.services.me_service.app_settings_service.is_trial_self_service_enabled",
        lambda _db, _user=None: False,
    )
    monkeypatch.setattr(
        "app.services.app_settings_service.is_trial_self_service_enabled",
        lambda _db, _user=None: False,
    )


def test_me_service_free_user(monkeypatch) -> None:
    user = _user()
    plan = _plan("FREE", "Free")
    sub = _subscription(user.id, "FREE")
    _patch_repos(monkeypatch, user=user, subscription=sub, plan=plan, features_by_plan={"FREE": []})

    me = me_service.get_me_for_user_id(DB, user.id)
    assert me is not None
    assert me.plan.id == "FREE"
    assert me.max_chapter == 5
    assert me.features == []
    assert me.trial.active is False
    assert me.confusion_teaser_percent == 0


def test_me_service_trial_unions_features_on_free(monkeypatch) -> None:
    ends = datetime.now(UTC) + timedelta(days=2)
    user = _user(trial_ends_at=ends)
    plan = _plan("FREE", "Free")
    sub = _subscription(user.id, "FREE")
    _patch_repos(monkeypatch, user=user, subscription=sub, plan=plan, features_by_plan={"FREE": []})

    me = me_service.get_me_for_user_id(DB, user.id)
    assert me is not None
    assert me.trial.active is True
    assert me.trial.ends_at == ends
    assert me.features == ["UVACHA", "NUMBERING", "CONFUSION"]
    assert me.confusion_teaser_percent == 0


def test_me_service_pro_plan(monkeypatch) -> None:
    user = _user()
    plan = _plan("PRO", "Pro", max_chapter=18, teaser=0)
    sub = _subscription(user.id, "PRO")
    pro_features = ["ALL_CHAPTERS", "UVACHA", "CONFUSION"]
    _patch_repos(
        monkeypatch,
        user=user,
        subscription=sub,
        plan=plan,
        features_by_plan={"PRO": pro_features},
    )

    me = me_service.get_me_for_user_id(DB, user.id)
    assert me is not None
    assert me.plan.id == "PRO"
    assert me.max_chapter == 18
    assert me.features == pro_features
    assert me.confusion_teaser_percent == 0


def test_get_me_http_with_real_me_stack(monkeypatch) -> None:
    user = _user(metadata={"name": "Ada", "state": "Telangana"})
    plan = _plan("FREE", "Free")
    sub = _subscription(user.id, "FREE")
    _patch_repos(monkeypatch, user=user, subscription=sub, plan=plan, features_by_plan={"FREE": []})

    session_id = uuid.uuid4()
    access = create_access_token(user_id=user.id, session_id=session_id)

    monkeypatch.setattr(
        session_service,
        "get_user_from_access_token",
        lambda _db, _token: (user.id, session_id),
    )

    response = client.get("/api/me", headers={"Authorization": f"Bearer {access}"})
    assert response.status_code == 200
    body = response.json()
    assert body["user_id"] == str(user.id)
    assert body["profile"]["name"] == "Ada"
    assert body["profile"]["city"] == "Telangana"
    assert body["plan"]["id"] == "FREE"


def test_get_me_unauthorized_without_bearer() -> None:
    assert client.get("/api/me").status_code == 401