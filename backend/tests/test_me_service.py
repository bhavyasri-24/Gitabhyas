from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

import uuid

from app.db.models.user import User
from app.services import entitlement_service
from app.services.me_service import build_me_response, profile_from_user


def test_profile_from_user_maps_onboarding_state_to_city() -> None:
    user = User(
        phone="+919876543210",
        display_locale="te",
        metadata_={"name": "Ada", "dob": "1990-01-15", "state": "Telangana"},
    )
    profile = profile_from_user(user)
    assert profile.name == "Ada"
    assert profile.dob == "1990-01-15"
    assert profile.city == "Telangana"
    assert profile.language == "te"


def test_profile_prefers_metadata_language() -> None:
    user = User(
        phone="+919876543210",
        display_locale="te",
        metadata_={"language": "hi"},
    )
    assert profile_from_user(user).language == "hi"


def test_build_me_response_uses_entitlements(monkeypatch) -> None:
    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        phone="+919876543210",
        display_locale="te",
        metadata_={},
    )
    ends = datetime.now(UTC) + timedelta(days=2)
    resolved = entitlement_service.ResolvedEntitlements(
        plan_id="FREE",
        plan_name="Free",
        max_chapter=5,
        features=("UVACHA", "NUMBERING", "CONFUSION"),
        confusion_teaser_pct=0,
        trial_active=True,
        trial_ends_at=ends,
    )

    db = MagicMock()
    monkeypatch.setattr(
        entitlement_service,
        "resolve_for_user",
        lambda _db, _user, now=None: resolved,
    )
    monkeypatch.setattr(
        "app.services.me_service.app_settings_service.is_trial_self_service_enabled",
        lambda _db, _user=None: False,
    )
    monkeypatch.setattr(
        "app.services.me_service.subscription_repo.get_active_for_user",
        lambda _db, _uid: None,
    )

    me = build_me_response(db, user)
    assert me.user_id == str(user_id)
    assert me.plan.id == "FREE"
    assert me.max_chapter == 5
    assert me.features == ["UVACHA", "NUMBERING", "CONFUSION"]
    assert me.trial.active is True
    assert me.trial.ends_at == ends
    assert me.trial.eligible is False
    assert me.confusion_teaser_percent == 0