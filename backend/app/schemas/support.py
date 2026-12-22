from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

SupportFeatureId = Literal["ALL_CHAPTERS", "UVACHA", "NUMBERING", "CONFUSION"]
SupportPlanId = Literal["FREE", "PLUS", "PRO", "PREMIUM"]


class SupportUserEntitlementsRequest(BaseModel):
    phone: str | None = Field(default=None, max_length=20)
    user_id: uuid.UUID | None = None
    set_features: list[SupportFeatureId] | None = Field(
        default=None,
        description="Replace support_features entirely; omit to leave unchanged.",
    )
    max_chapter: int | None = Field(default=None, ge=1, le=18)
    clear_max_chapter: bool = False
    grant_trial: bool = False
    trial_ends_at: datetime | None = None
    clear_trial: bool = False
    set_plan_id: SupportPlanId | None = Field(
        default=None,
        description="Set subscriptions.plan_id without payment (FREE / PLUS / PRO / PREMIUM).",
    )
    plan_ends_at: datetime | None = Field(
        default=None,
        description="Paid plan access end; omit for open-ended support grant.",
    )
    plan_period_days: int | None = Field(default=None, ge=1, le=3650)
    set_flags: dict[str, bool] | None = Field(
        default=None,
        description="Per-user feature flags (users.metadata.feature_flag_bitset), e.g. {\"trial\": true}.",
    )

    @model_validator(mode="after")
    def require_user_lookup(self) -> SupportUserEntitlementsRequest:
        if not self.phone and self.user_id is None:
            raise ValueError("Provide phone or user_id.")
        return self


class SupportSettingsRequest(BaseModel):
    trial_self_service_enabled: bool


class SupportSettingsResponse(BaseModel):
    ok: bool = True
    trial_self_service_enabled: bool


class FeatureFlagBit(BaseModel):
    name: str
    bit: int
    enabled: bool
    description: str = ""


class SupportFeatureFlagsResponse(BaseModel):
    ok: bool = True
    bitset: int
    flags: list[FeatureFlagBit]


class SupportFeatureFlagsPutRequest(BaseModel):
    flags: dict[str, bool]


class SupportUserEntitlementsResponse(BaseModel):
    ok: bool = True
    user_id: str
    phone: str
    support_features: list[str]
    support_max_chapter: int | None = None
    trial_ends_at: datetime | None = None
    features: list[str]
    max_chapter: int
    plan_id: str
    feature_flag_bitset: int = 0
    flags: list[FeatureFlagBit] = Field(default_factory=list)