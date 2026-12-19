class TrialError(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: str = "trial_error",
        status_code: int = 400,
    ) -> None:
        self.message = message
        self.code = code
        self.status_code = status_code
        super().__init__(message)


class TrialAlreadyUsedError(TrialError):
    def __init__(self, message: str = "Trial was already used on this account.") -> None:
        super().__init__(message, code="trial_already_used", status_code=409)


class TrialAlreadyActiveError(TrialError):
    def __init__(self, message: str = "Trial is already active.") -> None:
        super().__init__(message, code="trial_already_active", status_code=409)