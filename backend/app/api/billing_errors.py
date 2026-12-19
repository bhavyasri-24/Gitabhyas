from fastapi import HTTPException

from app.core.billing_errors import BillingError


def http_error_from_billing(exc: BillingError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail={"message": exc.message, "code": exc.code},
    )