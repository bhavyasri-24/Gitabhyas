class BillingError(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: str = "billing_error",
        status_code: int = 400,
    ) -> None:
        self.message = message
        self.code = code
        self.status_code = status_code
        super().__init__(message)


class BillingRateLimitedError(BillingError):
    def __init__(self, message: str = "Too many checkout requests. Try again later.") -> None:
        super().__init__(message, code="billing_rate_limited", status_code=429)


class CashfreeError(BillingError):
    def __init__(self, message: str = "Payment gateway error.") -> None:
        super().__init__(message, code="cashfree_error", status_code=502)


class WebhookSignatureError(BillingError):
    def __init__(self, message: str = "Invalid webhook signature.") -> None:
        super().__init__(message, code="webhook_signature_invalid", status_code=401)