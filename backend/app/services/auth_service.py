from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.adapters import msg91_widget, redis as redis_adapter
from app.adapters.redis import OtpPurpose
from app.adapters.sms import generate_otp_code, send_otp_sms
from app.core.exceptions import (
    AuthError,
    OtpInvalidError,
    OtpRateLimitedError,
    SetupTokenInvalidError,
)
from app.core.phone import normalize_phone, phone_digits_key
from app.core.security import hash_password, verify_password
from app.repositories import subscription_repo, user_repo

AuthStatus = str  # needs_signup | needs_onboarding | needs_login


def _assert_otp_purpose_allowed(db: Session, *, phone: str, purpose: OtpPurpose) -> None:
    """Same rules for send-otp, verify-otp, and verify-widget-otp."""
    user = user_repo.get_by_phone(db, phone)
    if purpose == "signup":
        if user and user.password_set_at is not None:
            raise AuthError("Account exists. Log in with your password.", code="account_exists")
    elif purpose == "reset":
        if not user or user.phone_verified_at is None:
            raise AuthError("No verified account for this number.", code="account_not_found")
    else:
        raise AuthError("Invalid purpose.", code="invalid_purpose")


def resolve_auth_status(db: Session, phone: str) -> AuthStatus:
    user = user_repo.get_by_phone(db, phone)
    if user is None or user.phone_verified_at is None:
        return "needs_signup"
    if user.password_set_at is None:
        return "needs_onboarding"
    return "needs_login"


def send_otp(
    db: Session,
    *,
    raw_phone: str,
    purpose: OtpPurpose,
    ip: str | None,
) -> tuple[int, int]:
    from app.config import get_settings

    settings = get_settings()
    phone = normalize_phone(raw_phone)
    phone_key = phone_digits_key(phone)
    _assert_otp_purpose_allowed(db, phone=phone, purpose=purpose)

    allowed, msg = redis_adapter.check_send_otp_allowed(phone_key=phone_key, ip=ip or "")
    if not allowed:
        raise OtpRateLimitedError(msg or "Rate limited.")

    code = generate_otp_code()
    redis_adapter.store_otp(purpose=purpose, phone_key=phone_key, code=code)
    resend_after = (
        60
        if settings.msg91_otp_enabled
        else settings.otp_resend_cooldown_seconds
    )
    redis_adapter.set_send_cooldown(phone_key, resend_after)
    send_otp_sms(phone=phone, code=code, purpose=purpose)

    return settings.otp_ttl_seconds, resend_after


def _finalize_phone_verification(
    db: Session,
    *,
    phone: str,
    purpose: OtpPurpose,
) -> tuple[uuid.UUID, str]:
    user = user_repo.get_by_phone(db, phone)
    if user is None:
        user = user_repo.create_user(db, phone)
    user_repo.mark_phone_verified(db, user)

    if not subscription_repo.has_active_free_subscription(db, user.id):
        subscription_repo.create_free_subscription(db, user.id)

    db.commit()
    db.refresh(user)

    setup_token = redis_adapter.create_setup_token(user_id=user.id, purpose=purpose)
    return user.id, setup_token


def verify_widget_otp(
    db: Session,
    *,
    raw_phone: str,
    purpose: OtpPurpose,
    access_token: str,
) -> tuple[uuid.UUID, str]:
    msg91_widget.verify_widget_access_token(access_token)
    phone = normalize_phone(raw_phone)
    _assert_otp_purpose_allowed(db, phone=phone, purpose=purpose)
    return _finalize_phone_verification(db, phone=phone, purpose=purpose)


def verify_otp(
    db: Session,
    *,
    raw_phone: str,
    purpose: OtpPurpose,
    code: str,
) -> tuple[uuid.UUID, str]:
    phone = normalize_phone(raw_phone)
    phone_key = phone_digits_key(phone)

    if not redis_adapter.verify_and_consume_otp(purpose=purpose, phone_key=phone_key, code=code):
        raise OtpInvalidError()

    _assert_otp_purpose_allowed(db, phone=phone, purpose=purpose)
    return _finalize_phone_verification(db, phone=phone, purpose=purpose)


def complete_onboarding(
    db: Session,
    *,
    setup_token: str,
    password: str,
    confirm_password: str,
    name: str,
    dob: str,
    state: str,
    device_id: str,
    ip: str | None,
    user_agent: str | None,
) -> tuple[str, str, uuid.UUID]:
    from app.services import session_service

    if password != confirm_password:
        raise AuthError("Passwords do not match.", code="password_mismatch")

    consumed = redis_adapter.consume_setup_token(setup_token)
    if not consumed:
        raise SetupTokenInvalidError()
    user_id, purpose = consumed
    if purpose != "signup":
        raise AuthError("Invalid setup token for onboarding.", code="invalid_setup_purpose")

    user = user_repo.get_by_id(db, user_id)
    if not user:
        raise SetupTokenInvalidError()

    user_repo.set_password(db, user, hash_password(password))
    user_repo.merge_profile_metadata(
        db,
        user,
        {"name": name.strip(), "dob": dob.strip(), "state": state.strip()},
    )
    db.commit()

    return session_service.start_session(
        db,
        user_id=user_id,
        device_id=device_id,
        ip=ip,
        user_agent=user_agent,
    )


def reset_password(
    db: Session,
    *,
    setup_token: str,
    password: str,
    confirm_password: str,
) -> None:
    if password != confirm_password:
        raise AuthError("Passwords do not match.", code="password_mismatch")

    consumed = redis_adapter.consume_setup_token(setup_token)
    if not consumed:
        raise SetupTokenInvalidError()
    user_id, purpose = consumed
    if purpose != "reset":
        raise AuthError("Invalid setup token for password reset.", code="invalid_setup_purpose")

    user = user_repo.get_by_id(db, user_id)
    if not user:
        raise SetupTokenInvalidError()

    user_repo.set_password(db, user, hash_password(password))
    from app.repositories import session_repo

    session_repo.revoke_all_for_user(db, user.id)
    db.commit()