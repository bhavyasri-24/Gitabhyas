from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MePlanSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str


class MeTrialSchema(BaseModel):
    active: bool
    ends_at: datetime | None = None
    eligible: bool = Field(
        description="True when this account has never started a trial (one per phone).",
    )


class MeProfileSchema(BaseModel):
    name: str | None = None
    dob: str | None = None
    city: str | None = None
    language: str = Field(description="Practice UI language; defaults to display_locale")


class MeProfilePatchRequest(BaseModel):
    """Partial update; only sent fields are merged into users.metadata."""

    name: str | None = Field(default=None, max_length=120)
    dob: str | None = Field(default=None, max_length=32, description="ISO date string, e.g. 1990-01-15")
    city: str | None = Field(default=None, max_length=80)
    language: str | None = Field(default=None, max_length=16, description="Locale code, e.g. te")


class MeResponse(BaseModel):
    """GET /api/me — account, plan, entitlements, profile (snake_case JSON like /auth)."""

    user_id: str
    phone: str
    display_locale: str
    plan: MePlanSchema
    max_chapter: int
    features: list[str]
    trial: MeTrialSchema
    confusion_teaser_percent: int
    profile: MeProfileSchema