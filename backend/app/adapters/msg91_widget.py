from __future__ import annotations

import logging
from typing import Any

import httpx

from app.config import get_settings
from app.core.exceptions import AuthError

logger = logging.getLogger("gitabhyas.msg91")

_VERIFY_URL = "https://control.msg91.com/api/v5/widget/verifyAccessToken"


def resolve_msg91_authkey() -> str:
    settings = get_settings()
    return settings.msg91_authkey.strip()


def verify_widget_access_token(access_token: str) -> dict[str, Any]:
    """Server-side check required after MSG91 OTP widget client verify."""
    authkey = resolve_msg91_authkey()
    if not authkey:
        raise AuthError("MSG91_AUTHKEY is not configured.", code="msg91_not_configured")
    token = access_token.strip()
    if not token:
        raise AuthError("Access token is required.", code="widget_token_missing")

    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.post(
                _VERIFY_URL,
                headers={"Content-Type": "application/json"},
                json={"authkey": authkey, "access-token": token},
            )
    except httpx.HTTPError as exc:
        logger.exception("MSG91 verifyAccessToken unreachable")
        raise AuthError("Could not verify OTP with MSG91.", code="widget_verify_failed") from exc

    try:
        data = response.json()
    except ValueError as exc:
        logger.error("MSG91 verifyAccessToken invalid JSON status=%s", response.status_code)
        raise AuthError("Could not verify OTP with MSG91.", code="widget_verify_failed") from exc

    if response.status_code >= 400 or data.get("type") != "success":
        message = data.get("message") if isinstance(data, dict) else None
        logger.warning("MSG91 verifyAccessToken rejected: %s", message or response.text[:300])
        raise AuthError(
            str(message) if message else "OTP verification failed.",
            code="widget_verify_failed",
        )

    if not isinstance(data, dict):
        return {}
    return data