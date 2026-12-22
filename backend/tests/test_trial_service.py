from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

import pytest
import uuid

from app.core.trial_errors import TrialAlreadyActiveError, TrialAlreadyUsedError
from app.db.models.user import User
from app.services import trial_service


def test_trial_end_uses_minutes_when_configured(monkeypatch) -> None:
    from app.config import Settings

    monkeypatch.setattr(
        "app.services.trial_service.get_settings",
        lambda: Settings(trial_days=3, trial_duration_minutes=15),
    )
    start = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)
    end = trial_service.trial_end_from_start(start)
    assert end == start + timedelta(minutes=15)


def test_start_trial_sets_clock_once(monkeypatch) -> None:
    user_id = uuid.uuid4()
    user = User(id=user_id, phone="+919999999999")
    db = MagicMock()

    def get_by_id(_db, uid):
        assert uid == user_id
        return user

    monkeypatch.setattr("app.services.trial_service.user_repo.get_by_id", get_by_id)
    monkeypatch.setattr(
        "app.services.trial_service.get_settings",
        lambda: type(
            "S",
            (),
            {
                "trial_days": 3,
                "trial_duration_minutes": 0,
            },
        )(),
    )
    monkeypatch.setattr(
        "app.services.trial_service.app_settings_service.is_trial_self_service_enabled",
        lambda _db, _user=None: True,
    )
    monkeypatch.setattr(
        "app.services.trial_service.me_service.build_me_response",
        lambda _db, u, now=None: "me",
    )

    out = trial_service.start_trial(db, user_id=user_id)
    assert out == "me"
    assert user.trial_started_at is not None
    assert user.trial_ends_at is not None
    db.commit.assert_called_once()


def _enable_self_service(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.services.trial_service.app_settings_service.is_trial_self_service_enabled",
        lambda _db, _user=None: True,
    )


def test_start_trial_disabled_when_self_service_off(monkeypatch) -> None:
    from app.core.trial_errors import TrialError

    user_id = uuid.uuid4()
    user = User(id=user_id, phone="+919999999999")
    db = MagicMock()
    monkeypatch.setattr("app.services.trial_service.user_repo.get_by_id", lambda _db, _uid: user)
    monkeypatch.setattr(
        "app.services.trial_service.app_settings_service.is_trial_self_service_enabled",
        lambda _db, _user=None: False,
    )
    with pytest.raises(TrialError, match="not available"):
        trial_service.start_trial(db, user_id=user_id)


def test_start_trial_rejects_second_start() -> None:
    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        phone="+919999999999",
        trial_started_at=datetime.now(UTC) - timedelta(days=5),
        trial_ends_at=datetime.now(UTC) - timedelta(days=2),
    )
    db = MagicMock()
    monkeypatch = pytest.MonkeyPatch()
    _enable_self_service(monkeypatch)
    monkeypatch.setattr(
        "app.services.trial_service.user_repo.get_by_id",
        lambda _db, _uid: user,
    )
    with pytest.raises(TrialAlreadyUsedError):
        trial_service.start_trial(db, user_id=user_id)
    monkeypatch.undo()


def test_start_trial_rejects_while_active() -> None:
    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        phone="+919999999999",
        trial_started_at=datetime.now(UTC),
        trial_ends_at=datetime.now(UTC) + timedelta(days=1),
    )
    db = MagicMock()
    monkeypatch = pytest.MonkeyPatch()
    _enable_self_service(monkeypatch)
    monkeypatch.setattr(
        "app.services.trial_service.user_repo.get_by_id",
        lambda _db, _uid: user,
    )
    with pytest.raises(TrialAlreadyActiveError):
        trial_service.start_trial(db, user_id=user_id)
    monkeypatch.undo()