from fastapi import HTTPException

from app.core.trial_errors import TrialError


def http_error_from_trial(exc: TrialError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail={"message": exc.message, "code": exc.code},
    )