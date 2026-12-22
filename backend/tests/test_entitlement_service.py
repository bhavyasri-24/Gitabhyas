from datetime import UTC, datetime, timedelta

from app.db.models.user import User
from app.services import entitlement_service as svc


def _user(*, trial_ends_at: datetime | None = None) -> User:
    return User(phone="+919999999999", trial_ends_at=trial_ends_at)


def test_trial_status_inactive_when_never_started() -> None:
    active, ends = svc.trial_status(_user())
    assert active is False
    assert ends is None


def test_trial_status_active_before_ends_at() -> None:
    ends = datetime.now(UTC) + timedelta(days=1)
    active, returned = svc.trial_status(_user(trial_ends_at=ends))
    assert active is True
    assert returned == ends


def test_trial_status_inactive_after_ends_at() -> None:
    ends = datetime.now(UTC) - timedelta(hours=1)
    now = datetime.now(UTC)
    active, returned = svc.trial_status(_user(trial_ends_at=ends), now=now)
    assert active is False
    assert returned == ends


def test_merge_plan_and_trial_features_unions_trial_bundle() -> None:
    merged = svc.merge_plan_and_trial_features(["ALL_CHAPTERS"], trial_active=True)
    assert merged == ("ALL_CHAPTERS", "UVACHA", "NUMBERING", "CONFUSION")


def test_merge_plan_and_trial_only_adds_trial_modes_on_free() -> None:
    merged = svc.merge_plan_and_trial_features([], trial_active=True)
    assert merged == ("UVACHA", "NUMBERING", "CONFUSION")


def test_merge_no_duplicates_when_plan_already_has_pro_features() -> None:
    merged = svc.merge_plan_and_trial_features(
        ["ALL_CHAPTERS", "UVACHA", "NUMBERING", "CONFUSION"],
        trial_active=True,
    )
    assert merged == ("ALL_CHAPTERS", "UVACHA", "NUMBERING", "CONFUSION")


def test_effective_confusion_teaser_zero_during_trial() -> None:
    assert svc.effective_confusion_teaser_pct(15, trial_active=True) == 0
    assert svc.effective_confusion_teaser_pct(15, trial_active=False) == 15


def test_has_feature() -> None:
    resolved = svc.ResolvedEntitlements(
        plan_id="FREE",
        plan_name="Free",
        max_chapter=5,
        features=("UVACHA",),
        confusion_teaser_pct=0,
        trial_active=True,
        trial_ends_at=None,
    )
    assert svc.has_feature(resolved, "UVACHA")
    assert not svc.has_feature(resolved, "CONFUSION")