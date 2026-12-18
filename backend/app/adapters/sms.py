import logging
import secrets
import sys

from app.config import get_settings

logger = logging.getLogger("gitabhyas.sms")


def generate_otp_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def send_otp_sms(*, phone: str, code: str, purpose: str) -> None:
    settings = get_settings()
    if settings.sms_dry_run:
        logger.info("SMS_DRY_RUN otp purpose=%s phone=%s code=%s", purpose, phone, code)
        # Uvicorn often hides app loggers; stderr always appears in the API terminal.
        sys.stderr.write(
            f"\n>>> DEV OTP ({purpose}) for {phone}: {code} "
            f"(expires in {settings.otp_ttl_seconds}s) <<<\n"
        )
        sys.stderr.flush()
        return
    # Vendor integration (MSG91 / 2Factor) plugs in here.
    raise NotImplementedError("SMS vendor not configured; set SMS_DRY_RUN=true for development.")