from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.base import not_deleted_clause
from app.db.models.session import UserSession


def revoke_all_for_user(db: Session, user_id: uuid.UUID) -> None:
    now = datetime.now(UTC)
    stmt = (
        update(UserSession)
        .where(
            UserSession.user_id == user_id,
            UserSession.revoked_at.is_(None),
            not_deleted_clause(UserSession),
        )
        .values(revoked_at=now)
    )
    db.execute(stmt)


def get_active_by_refresh_hash(db: Session, refresh_hash: str) -> UserSession | None:
    stmt = select(UserSession).where(
        UserSession.refresh_token_hash == refresh_hash,
        UserSession.revoked_at.is_(None),
        not_deleted_clause(UserSession),
    )
    return db.scalars(stmt).first()


def get_by_id(db: Session, session_id: uuid.UUID) -> UserSession | None:
    stmt = select(UserSession).where(
        UserSession.id == session_id,
        not_deleted_clause(UserSession),
    )
    return db.scalars(stmt).first()


def create_session(
    db: Session,
    *,
    user_id: uuid.UUID,
    device_id: str,
    refresh_token_hash: str,
    access_jti: str | None,
    ip_address: str | None,
    user_agent: str | None,
) -> UserSession:
    settings = get_settings()
    now = datetime.now(UTC)
    row = UserSession(
        user_id=user_id,
        device_id=device_id,
        refresh_token_hash=refresh_token_hash,
        access_token_jti=access_jti,
        ip_address=ip_address,
        user_agent=user_agent,
        last_seen_at=now,
        expires_at=now + timedelta(seconds=settings.jwt_refresh_ttl_seconds),
    )
    db.add(row)
    db.flush()
    return row


def revoke_session(db: Session, session: UserSession) -> None:
    if session.revoked_at is None:
        session.revoked_at = datetime.now(UTC)