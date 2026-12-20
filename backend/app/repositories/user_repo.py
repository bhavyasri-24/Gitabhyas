from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import not_deleted_clause
from app.db.models.user import User


def get_by_phone(db: Session, phone: str) -> User | None:
    stmt = select(User).where(User.phone == phone, not_deleted_clause(User))
    return db.scalars(stmt).first()


def get_by_id(db: Session, user_id: uuid.UUID) -> User | None:
    stmt = select(User).where(User.id == user_id, not_deleted_clause(User))
    return db.scalars(stmt).first()


def create_user(db: Session, phone: str) -> User:
    user = User(phone=phone)
    db.add(user)
    db.flush()
    return user


def mark_phone_verified(db: Session, user: User) -> None:
    if user.phone_verified_at is None:
        user.phone_verified_at = datetime.now(UTC)


def set_password(db: Session, user: User, password_hash: str) -> None:
    user.password_hash = password_hash
    user.password_set_at = datetime.now(UTC)


def merge_profile_metadata(db: Session, user: User, profile: dict[str, Any]) -> None:
    meta = dict(user.metadata_ or {})
    for key, value in profile.items():
        if value is not None:
            meta[key] = value
    user.metadata_ = meta