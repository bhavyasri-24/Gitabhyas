import logging
import secrets
import sys

from app.adapters import sms_vendors
from app.config import Settings, get_settings
from app.core.exceptions import SmsDeliveryError

logger = logging.getLogger("gitabhyas.sms")


def generate_otp_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _send_via_provider(settings: Settings, *, phone: str, code: str, purpose: str) -> None:
    provider = (settings.sms_provider or "msg91").strip().lower()
    if provider == "msg91":
        sms_vendors.send_msg91_otp(settings, phone=phone, code=code, purpose=purpose)
        return
    if provider == "twilio":
        sms_vendors.send_twilio_sms(settings, phone=phone, code=code, purpose=purpose)
        return
    raise SmsDeliveryError(f"Unknown SMS_PROVIDER '{settings.sms_provider}'.")


def send_otp_sms(*, phone: str, code: str, purpose: str) -> None:
    settings = get_settings()
    if settings.sms_dry_run:
        # Never log the code at INFO (aggregators); dev-only banner on stderr.
        logger.info("SMS_DRY_RUN otp purpose=%s phone=%s", purpose, phone)
        sys.stderr.write(
            f"\n>>> DEV OTP ({purpose}) for {phone}: {code} "
            f"(expires in {settings.otp_ttl_seconds}s) <<<\n"
        )
        sys.stderr.flush()
        return

    _send_via_provider(settings, phone=phone, code=code, purpose=purpose)
    logger.info("SMS sent purpose=%s phone=%s provider=%s", purpose, phone, settings.sms_provider)