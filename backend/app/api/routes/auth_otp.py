from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.auth_errors import http_error_from_auth
from app.api.deps import get_db
from app.core.exceptions import AuthError
from app.core.phone import normalize_phone
from app.schemas.auth import (
    AuthStatusRequest,
    AuthStatusResponse,
    SendOtpRequest,
    SendOtpResponse,
    VerifyOtpRequest,
    VerifyOtpResponse,
    VerifyWidgetOtpRequest,
    VerifyWidgetOtpResponse,
)
from app.config import get_settings
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return None


@router.post("/status", response_model=AuthStatusResponse)
def auth_status(body: AuthStatusRequest, db: Session = Depends(get_db)) -> AuthStatusResponse:
    try:
        phone = normalize_phone(body.phone)
    except ValueError as exc:
        raise http_error_from_auth(AuthError(str(exc), code="invalid_phone")) from exc
    status_value = auth_service.resolve_auth_status(db, phone)
    return AuthStatusResponse(status=status_value)  # type: ignore[arg-type]


@router.post("/send-otp", response_model=SendOtpResponse)
def send_otp(
    body: SendOtpRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> SendOtpResponse:
    if get_settings().msg91_otp_enabled:
        raise http_error_from_auth(
            AuthError(
                "Local send-otp is disabled when MSG91 OTP is enabled.",
                code="local_otp_disabled",
            )
        )
    try:
        expires, resend_after = auth_service.send_otp(
            db,
            raw_phone=body.phone,
            purpose=body.purpose,
            ip=_client_ip(request),
        )
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    except ValueError as exc:
        raise http_error_from_auth(AuthError(str(exc), code="invalid_phone")) from exc
    return SendOtpResponse(expires_in=expires, resend_after=resend_after)


@router.post("/verify-widget-otp", response_model=VerifyWidgetOtpResponse)
def verify_widget_otp(
    body: VerifyWidgetOtpRequest,
    db: Session = Depends(get_db),
) -> VerifyWidgetOtpResponse:
    """Verify MSG91 widget access token, then issue setup_token (same as verify-otp)."""
    if not get_settings().msg91_otp_enabled:
        raise http_error_from_auth(
            AuthError(
                "MSG91 OTP is disabled on this server. Use local /auth/verify-otp.",
                code="msg91_disabled",
            )
        )
    try:
        user_id, setup_token = auth_service.verify_widget_otp(
            db,
            raw_phone=body.phone,
            purpose=body.purpose,
            access_token=body.access_token,
        )
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    except ValueError as exc:
        raise http_error_from_auth(AuthError(str(exc), code="invalid_phone")) from exc
    return VerifyWidgetOtpResponse(setup_token=setup_token, user_id=str(user_id))


@router.post("/verify-otp", response_model=VerifyOtpResponse)
def verify_otp(body: VerifyOtpRequest, db: Session = Depends(get_db)) -> VerifyOtpResponse:
    if get_settings().msg91_otp_enabled:
        raise http_error_from_auth(
            AuthError(
                "Local verify-otp is disabled when MSG91 OTP is enabled.",
                code="local_otp_disabled",
            )
        )
    try:
        user_id, setup_token = auth_service.verify_otp(
            db,
            raw_phone=body.phone,
            purpose=body.purpose,
            code=body.code,
        )
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    except ValueError as exc:
        raise http_error_from_auth(AuthError(str(exc), code="invalid_phone")) from exc
    return VerifyOtpResponse(setup_token=setup_token, user_id=str(user_id))