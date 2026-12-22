from fastapi import Header, HTTPException, status

from app.config import get_settings
from app.services.support_service import support_api_enabled


def require_support_secret(
    x_support_secret: str | None = Header(default=None, alias="X-Support-Secret"),
) -> None:
    if not support_api_enabled():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found",
        )
    settings = get_settings()
    if not x_support_secret or x_support_secret != settings.support_api_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid support credentials",
        )