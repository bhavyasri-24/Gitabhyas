"""Compatibility wrappers for the trial flag (global bitset or per-user metadata)."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.db.models.user import User
from app.services import feature_flag_service


def is_trial_self_service_enabled(db: Session, user: User | None = None) -> bool:
    return feature_flag_service.is_trial_self_service_enabled(db, user)


def set_trial_self_service_enabled(db: Session, enabled: bool) -> bool:
    return feature_flag_service.set_trial_self_service_enabled(db, enabled)
