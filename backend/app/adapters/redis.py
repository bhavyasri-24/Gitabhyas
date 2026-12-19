from __future__ import annotations

import json
import uuid
from functools import lru_cache
from typing import Literal

import redis

from app.config import get_settings
from app.core.security import hash_otp, verify_otp

OtpPurpose = Literal["signup", "reset"]
SetupPurpose = Literal["signup", "reset"]

_KEY_PREFIX = "gitabhyas"


@lru_cache
def get_redis_client() -> redis.Redis:
    settings = get_settings()
    return redis.Redis.from_url(settings.redis_url, decode_responses=True)


def _otp_key(purpose: OtpPurpose, phone_key: str) -> str:
    return f"{_KEY_PREFIX}:otp:{purpose}:{phone_key}"


def _otp_attempts_key(purpose: OtpPurpose, phone_key: str) -> str:
    return f"{_KEY_PREFIX}:otp_attempts:{purpose}:{phone_key}"


def _send_cooldown_key(phone_key: str) -> str:
    return f"{_KEY_PREFIX}:cooldown:send_otp:{phone_key}"


def _rate_send_phone_key(phone_key: str) -> str:
    return f"{_KEY_PREFIX}:rl:send_otp:phone:{phone_key}"


def _rate_send_ip_key(ip: str) -> str:
    return f"{_KEY_PREFIX}:rl:send_otp:ip:{ip}"


def _rate_login_phone_key(phone_key: str) -> str:
    return f"{_KEY_PREFIX}:rl:login:phone:{phone_key}"


def _rate_login_ip_key(ip: str) -> str:
    return f"{_KEY_PREFIX}:rl:login:ip:{ip}"


def _setup_key(token: str) -> str:
    return f"{_KEY_PREFIX}:setup:{token}"


def check_send_otp_allowed(*, phone_key: str, ip: str) -> tuple[bool, str | None]:
    r = get_redis_client()
    if r.exists(_send_cooldown_key(phone_key)):
        return False, "Wait a few seconds before requesting another code."
    if _incr_with_ttl(_rate_send_phone_key(phone_key), 3600) > 5:
        return False, "Too many codes for this number. Try again later."
    if ip and _incr_with_ttl(_rate_send_ip_key(ip), 3600) > 20:
        return False, "Too many requests from this network."
    return True, None


def _incr_with_ttl(key: str, ttl_seconds: int) -> int:
    r = get_redis_client()
    count = r.incr(key)
    if count == 1:
        r.expire(key, ttl_seconds)
    return int(count)


def store_otp(*, purpose: OtpPurpose, phone_key: str, code: str) -> None:
    settings = get_settings()
    r = get_redis_client()
    r.set(_otp_key(purpose, phone_key), hash_otp(code), ex=settings.otp_ttl_seconds)
    r.delete(_otp_attempts_key(purpose, phone_key))


def set_send_cooldown(phone_key: str, seconds: int = 60) -> None:
    get_redis_client().set(_send_cooldown_key(phone_key), "1", ex=seconds)


def verify_and_consume_otp(*, purpose: OtpPurpose, phone_key: str, code: str) -> bool:
    r = get_redis_client()
    key = _otp_key(purpose, phone_key)
    stored = r.get(key)
    if not stored:
        return False
    if not verify_otp(code.strip(), stored):
        attempts = r.incr(_otp_attempts_key(purpose, phone_key))
        if attempts == 1:
            r.expire(_otp_attempts_key(purpose, phone_key), 900)
        if attempts >= 5:
            r.delete(key)
        return False
    r.delete(key)
    r.delete(_otp_attempts_key(purpose, phone_key))
    return True


def create_setup_token(*, user_id: uuid.UUID, purpose: SetupPurpose) -> str:
    settings = get_settings()
    token = str(uuid.uuid4())
    payload = json.dumps({"user_id": str(user_id), "purpose": purpose})
    get_redis_client().set(_setup_key(token), payload, ex=settings.setup_token_ttl_seconds)
    return token


def consume_setup_token(token: str) -> tuple[uuid.UUID, SetupPurpose] | None:
    r = get_redis_client()
    key = _setup_key(token)
    raw = r.get(key)
    if not raw:
        return None
    r.delete(key)
    data = json.loads(raw)
    return uuid.UUID(data["user_id"]), data["purpose"]


def check_login_allowed(*, phone_key: str, ip: str) -> tuple[bool, str | None]:
    r = get_redis_client()
    if int(r.get(_rate_login_phone_key(phone_key)) or 0) >= 10:
        return False, "Too many failed logins. Try again in 15 minutes."
    if ip and int(r.get(_rate_login_ip_key(ip)) or 0) >= 30:
        return False, "Too many failed logins. Try again later."
    return True, None


def record_login_failure(*, phone_key: str, ip: str) -> None:
    if phone_key:
        _incr_with_ttl(_rate_login_phone_key(phone_key), 900)
    if ip:
        _incr_with_ttl(_rate_login_ip_key(ip), 900)


def clear_login_failures(phone_key: str) -> None:
    r = get_redis_client()
    r.delete(_rate_login_phone_key(phone_key))


def _rate_checkout_user_key(user_id: uuid.UUID) -> str:
    return f"{_KEY_PREFIX}:rl:checkout:user:{user_id}"


def _rate_checkout_ip_key(ip: str) -> str:
    return f"{_KEY_PREFIX}:rl:checkout:ip:{ip}"


def check_checkout_allowed(
    *,
    user_id: uuid.UUID,
    ip: str,
    max_per_user_hour: int,
    max_per_ip_hour: int,
) -> tuple[bool, str | None]:
    if _incr_with_ttl(_rate_checkout_user_key(user_id), 3600) > max_per_user_hour:
        return False, "Too many checkout attempts. Try again later."
    if ip and _incr_with_ttl(_rate_checkout_ip_key(ip), 3600) > max_per_ip_hour:
        return False, "Too many checkout attempts from this network."
    return True, None