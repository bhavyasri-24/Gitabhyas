from fastapi import APIRouter

from app.config import get_settings
from app.core.sms_readiness import otp_mode

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, bool | str]:
    settings = get_settings()
    return {
        "ok": True,
        "env": settings.app_env.strip().lower() or "local",
        "otp": otp_mode(msg91_otp_enabled=settings.msg91_otp_enabled),
    }