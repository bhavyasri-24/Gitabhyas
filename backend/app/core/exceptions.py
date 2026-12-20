class AuthError(Exception):
    """Base auth failure; map to HTTP in routes."""

    def __init__(self, message: str, code: str = "auth_error") -> None:
        self.message = message
        self.code = code
        super().__init__(message)


class OtpRateLimitedError(AuthError):
    def __init__(self, message: str = "Too many OTP requests. Try again later.") -> None:
        super().__init__(message, code="otp_rate_limited")


class OtpInvalidError(AuthError):
    def __init__(self, message: str = "Invalid or expired OTP.") -> None:
        super().__init__(message, code="otp_invalid")


class SetupTokenInvalidError(AuthError):
    def __init__(self, message: str = "Session expired. Verify OTP again.") -> None:
        super().__init__(message, code="setup_token_invalid")


class LoginFailedError(AuthError):
    def __init__(self, message: str = "Invalid phone or password.") -> None:
        super().__init__(message, code="login_failed")


class LoginRateLimitedError(AuthError):
    def __init__(self, message: str = "Too many login attempts. Try again later.") -> None:
        super().__init__(message, code="login_rate_limited")


class SmsDeliveryError(AuthError):
    def __init__(self, message: str = "Could not send SMS. Try again shortly.") -> None:
        super().__init__(message, code="sms_failed")