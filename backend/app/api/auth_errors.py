from fastapi import HTTPException, status

from app.core.exceptions import (
    AuthError,
    LoginFailedError,
    LoginRateLimitedError,
    OtpInvalidError,
    OtpRateLimitedError,
    SetupTokenInvalidError,
    SmsDeliveryError,
)


def http_error_from_auth(exc: AuthError) -> HTTPException:
    if isinstance(exc, OtpRateLimitedError):
        return HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=exc.message)
    if isinstance(exc, LoginRateLimitedError):
        return HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=exc.message)
    if isinstance(exc, (OtpInvalidError, SetupTokenInvalidError, LoginFailedError)):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=exc.message)
    if exc.code in {"widget_verify_failed", "widget_token_missing", "msg91_not_configured"}:
        return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=exc.message)
    if exc.code == "account_exists":
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message)
    if exc.code == "account_not_found":
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message)
    if isinstance(exc, SmsDeliveryError):
        return HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=exc.message)
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=exc.message)