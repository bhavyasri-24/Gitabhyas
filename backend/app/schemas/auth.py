from typing import Literal

from pydantic import BaseModel, Field

OtpPurposeSchema = Literal["signup", "reset"]


class SendOtpRequest(BaseModel):
    phone: str
    purpose: OtpPurposeSchema = "signup"


class SendOtpResponse(BaseModel):
    ok: bool = True
    expires_in: int
    resend_after: int = 10


class VerifyOtpRequest(BaseModel):
    phone: str
    purpose: OtpPurposeSchema
    code: str = Field(min_length=4, max_length=8)


class VerifyOtpResponse(BaseModel):
    ok: bool = True
    setup_token: str
    user_id: str


class VerifyWidgetOtpRequest(BaseModel):
    phone: str
    purpose: OtpPurposeSchema
    access_token: str = Field(min_length=10)


class VerifyWidgetOtpResponse(BaseModel):
    ok: bool = True
    setup_token: str
    user_id: str


class AuthStatusRequest(BaseModel):
    phone: str


class AuthStatusResponse(BaseModel):
    status: Literal["needs_signup", "needs_onboarding", "needs_login"]


class CompleteOnboardingRequest(BaseModel):
    setup_token: str
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    dob: str = Field(description="ISO date string, e.g. 1988-05-01")
    state: str = Field(min_length=1, max_length=80)
    device_id: str = Field(min_length=8, max_length=64)


class ResetPasswordRequest(BaseModel):
    setup_token: str
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    phone: str
    password: str = Field(min_length=8, max_length=128)
    device_id: str = Field(min_length=8, max_length=64)


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


class TokenResponse(BaseModel):
    ok: bool = True
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class OkResponse(BaseModel):
    ok: bool = True