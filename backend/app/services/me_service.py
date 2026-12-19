from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from app.db.models.user import User
from app.repositories import user_repo
from app.schemas.me import (
    MePlanSchema,
    MeProfilePatchRequest,
    MeProfileSchema,
    MeResponse,
    MeTrialSchema,
)
from app.services import entitlement_service


def profile_from_user(user: User) -> MeProfileSchema:
    """Map users.metadata JSONB to API profile; onboarding stores name, dob, state."""
    meta: dict[str, Any] = dict(user.metadata_ or {})
    city = meta.get("city")
    if city is None and meta.get("state"):
        city = str(meta["state"])
    language = meta.get("language")
    if not language:
        language = user.display_locale
    name = meta.get("name")
    dob = meta.get("dob")
    return MeProfileSchema(
        name=str(name).strip() if isinstance(name, str) and name.strip() else None,
        dob=str(dob).strip() if isinstance(dob, str) and dob.strip() else None,
        city=str(city).strip() if isinstance(city, str) and city.strip() else None,
        language=str(language),
    )


def build_me_response(
    db: Session,
    user: User,
    *,
    now: datetime | None = None,
) -> MeResponse:
    ent = entitlement_service.resolve_for_user(db, user, now=now)
    return MeResponse(
        user_id=str(user.id),
        phone=user.phone,
        display_locale=user.display_locale,
        plan=MePlanSchema(id=ent.plan_id, name=ent.plan_name),
        max_chapter=ent.max_chapter,
        features=list(ent.features),
        trial=MeTrialSchema(
            active=ent.trial_active,
            ends_at=ent.trial_ends_at,
            eligible=user.trial_started_at is None,
        ),
        confusion_teaser_percent=ent.confusion_teaser_pct,
        profile=profile_from_user(user),
    )


def get_me_for_user_id(db: Session, user_id: uuid.UUID) -> MeResponse | None:
    user = user_repo.get_by_id(db, user_id)
    if user is None:
        return None
    return build_me_response(db, user)


def _normalize_optional_str(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def patch_profile(
    db: Session,
    user_id: uuid.UUID,
    body: MeProfilePatchRequest,
) -> MeResponse | None:
    user = user_repo.get_by_id(db, user_id)
    if user is None:
        return None

    updates = body.model_dump(exclude_unset=True)
    metadata_patch: dict[str, Any] = {}

    if "name" in updates:
        metadata_patch["name"] = _normalize_optional_str(updates["name"])
    if "dob" in updates:
        metadata_patch["dob"] = _normalize_optional_str(updates["dob"])
    if "city" in updates:
        city = _normalize_optional_str(updates["city"])
        metadata_patch["city"] = city
        if city is not None:
            metadata_patch["state"] = city

    if metadata_patch:
        user_repo.merge_profile_metadata(db, user, metadata_patch)

    if "language" in updates:
        lang = _normalize_optional_str(updates["language"])
        if lang is not None:
            user_repo.merge_profile_metadata(db, user, {"language": lang})
            user.display_locale = lang

    db.commit()
    db.refresh(user)
    return build_me_response(db, user)