from __future__ import annotations

import uuid
from datetime import UTC, datetime

import jwt
from sqlalchemy.orm import Session

from app.adapters import redis as redis_adapter
from app.core.exceptions import AuthError, LoginFailedError, LoginRateLimitedError
from app.core.phone import normalize_phone, phone_digits_key
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_refresh_token,
    new_refresh_token,
    verify_password,
)
from app.repositories import session_repo, user_repo


def start_session(
    db: Session,
    *,
    user_id: uuid.UUID,
    device_id: str,
    ip: str | None,
    user_agent: str | None,
) -> tuple[str, str, uuid.UUID]:
    session_repo.revoke_all_for_user(db, user_id)
    refresh_plain = new_refresh_token()
    refresh_hash = hash_refresh_token(refresh_plain)
    session = session_repo.create_session(
        db,
        user_id=user_id,
        device_id=device_id[:64],
        refresh_token_hash=refresh_hash,
        access_jti=None,
        ip_address=ip,
        user_agent=user_agent,
    )
    access = create_access_token(user_id=user_id, session_id=session.id)
    session.last_seen_at = datetime.now(UTC)
    db.commit()
    return access, refresh_plain, session.id


def login(
    db: Session,
    *,
    raw_phone: str,
    password: str,
    device_id: str,
    ip: str | None,
    user_agent: str | None,
) -> tuple[str, str, uuid.UUID]:
    phone = normalize_phone(raw_phone)
    phone_key = phone_digits_key(phone)

    allowed, msg = redis_adapter.check_login_allowed(phone_key=phone_key, ip=ip or "")
    if not allowed:
        raise LoginRateLimitedError(msg or "Rate limited.")

    user = user_repo.get_by_phone(db, phone)
    if not user or not verify_password(password, user.password_hash):
        redis_adapter.record_login_failure(phone_key=phone_key, ip=ip or "")
        db.commit()
        raise LoginFailedError()

    redis_adapter.clear_login_failures(phone_key)
    return start_session(
        db,
        user_id=user.id,
        device_id=device_id,
        ip=ip,
        user_agent=user_agent,
    )


def refresh_access(db: Session, *, refresh_token: str) -> tuple[str, str]:
    refresh_hash = hash_refresh_token(refresh_token)
    session = session_repo.get_active_by_refresh_hash(db, refresh_hash)
    if not session or session.revoked_at is not None:
        raise AuthError("Invalid refresh token.", code="refresh_invalid")
    if session.expires_at and session.expires_at < datetime.now(UTC):
        raise AuthError("Refresh token expired.", code="refresh_expired")

    user = user_repo.get_by_id(db, session.user_id)
    if not user:
        raise AuthError("User not found.", code="user_not_found")

    access = create_access_token(user_id=user.id, session_id=session.id)
    session.last_seen_at = datetime.now(UTC)
    db.commit()
    return access, refresh_token


def logout(db: Session, *, refresh_token: str) -> None:
    refresh_hash = hash_refresh_token(refresh_token)
    session = session_repo.get_active_by_refresh_hash(db, refresh_hash)
    if session:
        session_repo.revoke_session(db, session)
        db.commit()


def get_user_from_access_token(db: Session, token: str) -> tuple[uuid.UUID, uuid.UUID]:
    try:
        payload = decode_access_token(token)
    except jwt.PyJWTError as exc:
        raise AuthError("Invalid access token.", code="token_invalid") from exc
    if payload.get("type") != "access":
        raise AuthError("Invalid access token.", code="token_invalid")
    user_id = uuid.UUID(payload["sub"])
    session_id = uuid.UUID(payload["sid"])
    session = session_repo.get_by_id(db, session_id)
    if not session or session.revoked_at is not None:
        raise AuthError("Session revoked.", code="session_revoked")
    if session.user_id != user_id:
        raise AuthError("Session mismatch.", code="session_invalid")
    return user_id, session_id