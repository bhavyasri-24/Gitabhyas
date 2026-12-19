"""Production SMS checks. Widget OTP is MSG91; local OTP stays the default for dev."""


class SmsConfigError(RuntimeError):
    """Raised when MSG91 is turned on without the server auth key."""


def require_production_sms(*, msg91_otp_enabled: bool, msg91_authkey: str) -> None:
    """Refuse to boot if the widget path is enabled but MSG91_AUTHKEY is empty."""
    if not msg91_otp_enabled:
        return
    if not msg91_authkey.strip():
        raise SmsConfigError(
            "MSG91_OTP_ENABLED=true requires MSG91_AUTHKEY "
            "(server-only key used for verifyAccessToken)."
        )


def otp_mode(*, msg91_otp_enabled: bool) -> str:
    return "msg91" if msg91_otp_enabled else "local"
