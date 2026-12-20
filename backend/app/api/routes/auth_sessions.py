import uuid

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.api.auth_errors import http_error_from_auth
from app.api.deps import get_current_user_id, get_db
from app.config import get_settings
from app.core.exceptions import AuthError
from app.schemas.auth import (
    CompleteOnboardingRequest,
    LoginRequest,
    OkResponse,
    RefreshRequest,
    ResetPasswordRequest,
    TokenResponse,
)
from app.services import auth_service, session_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return None


def _user_agent(request: Request) -> str | None:
    return request.headers.get("user-agent")


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    secure = settings.auth_cookie_secure
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=refresh_token,
        httponly=True,
        secure=secure,
        # Cross-origin SPA (web host ≠ API host): None+Secure. Local http: Lax.
        samesite="none" if secure else "lax",
        max_age=settings.jwt_refresh_ttl_seconds,
        path="/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    secure = settings.auth_cookie_secure
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        path="/auth",
        secure=secure,
        samesite="none" if secure else "lax",
    )


def _token_response(
    response: Response,
    access: str,
    refresh: str,
) -> TokenResponse:
    _set_refresh_cookie(response, refresh)
    return TokenResponse(access_token=access, refresh_token=refresh)


@router.post("/complete-onboarding", response_model=TokenResponse)
def complete_onboarding(
    body: CompleteOnboardingRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    try:
        access, refresh, _ = auth_service.complete_onboarding(
            db,
            setup_token=body.setup_token,
            password=body.password,
            confirm_password=body.confirm_password,
            name=body.name,
            dob=body.dob,
            state=body.state,
            device_id=body.device_id,
            ip=_client_ip(request),
            user_agent=_user_agent(request),
        )
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    return _token_response(response, access, refresh)


@router.post("/reset-password", response_model=OkResponse)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)) -> OkResponse:
    try:
        auth_service.reset_password(
            db,
            setup_token=body.setup_token,
            password=body.password,
            confirm_password=body.confirm_password,
        )
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    return OkResponse()


@router.post("/login", response_model=TokenResponse)
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    try:
        access, refresh, _ = session_service.login(
            db,
            raw_phone=body.phone,
            password=body.password,
            device_id=body.device_id,
            ip=_client_ip(request),
            user_agent=_user_agent(request),
        )
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    except ValueError as exc:
        raise http_error_from_auth(AuthError(str(exc), code="invalid_phone")) from exc
    return _token_response(response, access, refresh)


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(
    body: RefreshRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    settings = get_settings()
    token = body.refresh_token or request.cookies.get(settings.refresh_cookie_name)
    if not token:
        raise http_error_from_auth(AuthError("Refresh token required.", code="refresh_missing"))
    try:
        access, refresh = session_service.refresh_access(db, refresh_token=token)
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    return _token_response(response, access, refresh)


@router.get("/session", response_model=OkResponse)
def session_active(
    _user_id: uuid.UUID = Depends(get_current_user_id),
) -> OkResponse:
    """Validate access token + DB session (revoked if logged in elsewhere)."""
    return OkResponse()


@router.post("/logout", response_model=OkResponse)
def logout(
    body: RefreshRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> OkResponse:
    settings = get_settings()
    token = body.refresh_token or request.cookies.get(settings.refresh_cookie_name)
    if token:
        session_service.logout(db, refresh_token=token)
    _clear_refresh_cookie(response)
    return OkResponse()