from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.trial_errors import TrialAlreadyActiveError, TrialAlreadyUsedError, TrialError
from app.repositories import user_repo
from app.schemas.me import MeResponse
from app.services import entitlement_service, me_service


def trial_end_from_start(started: datetime) -> datetime:
    settings = get_settings()
    if settings.trial_duration_minutes and settings.trial_duration_minutes > 0:
        return started + timedelta(minutes=settings.trial_duration_minutes)
    return started + timedelta(days=settings.trial_days)


def can_start_trial(user) -> bool:
    return user.trial_started_at is None


def start_trial(db: Session, *, user_id: uuid.UUID) -> MeResponse:
    user = user_repo.get_by_id(db, user_id)
    if user is None:
        raise TrialError("User not found.", code="user_not_found", status_code=401)

    if user.trial_started_at is not None:
        active, _ = entitlement_service.trial_status(user)
        if active:
            raise TrialAlreadyActiveError()
        raise TrialAlreadyUsedError()

    now = datetime.now(UTC)
    user.trial_started_at = now
    user.trial_ends_at = trial_end_from_start(now)
    db.commit()
    db.refresh(user)
    return me_service.build_me_response(db, user, now=now)