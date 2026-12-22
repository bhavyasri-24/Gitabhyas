from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.phone import normalize_phone
from app.repositories import subscription_repo, user_repo
from app.repositories.subscription_repo import FREE_PLAN_ID
from app.schemas.support import SupportUserEntitlementsRequest, SupportUserEntitlementsResponse
from app.core.feature_flags import METADATA_BITSET_KEY, decode_named
from app.services import entitlement_service, feature_flag_service, me_service, trial_service
from app.services.entitlement_service import SUPPORT_FEATURE_IDS, support_feature_list


class SupportError(Exception):
    def __init__(self, message: str, *, status_code: int = 400, code: str = "support_error") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def _find_user(db: Session, *, phone: str | None, user_id: uuid.UUID | None):
    if user_id is not None:
        user = user_repo.get_by_id(db, user_id)
        if user is None:
            raise SupportError("User not found.", code="user_not_found", status_code=404)
        return user
    try:
        normalized = normalize_phone(phone or "")
    except ValueError as exc:
        raise SupportError(str(exc), code="invalid_phone") from exc
    user = user_repo.get_by_phone(db, normalized)
    if user is None:
        raise SupportError("User not found.", code="user_not_found", status_code=404)
    return user


def apply_user_entitlements(
    db: Session,
    body: SupportUserEntitlementsRequest,
) -> SupportUserEntitlementsResponse:
    user = _find_user(db, phone=body.phone, user_id=body.user_id)
    meta: dict[str, Any] = dict(user.metadata_ or {})

    if body.set_features is not None:
        cleaned = [f for f in body.set_features if f in SUPPORT_FEATURE_IDS]
        meta["support_features"] = cleaned

    if body.clear_max_chapter:
        meta.pop("support_max_chapter", None)
    elif body.max_chapter is not None:
        meta["support_max_chapter"] = body.max_chapter

    user.metadata_ = meta
    now = datetime.now(UTC)

    if body.clear_trial:
        user.trial_started_at = None
        user.trial_ends_at = None
    elif body.grant_trial or body.trial_ends_at is not None:
        if body.trial_ends_at is not None:
            if body.trial_ends_at <= now:
                raise SupportError("trial_ends_at must be in the future.", code="invalid_trial_end")
            user.trial_started_at = now
            user.trial_ends_at = body.trial_ends_at
        else:
            user.trial_started_at = now
            user.trial_ends_at = trial_service.trial_end_from_start(now)

    if body.set_flags is not None:
        try:
            feature_flag_service.set_user_flags(user, body.set_flags)
            meta = dict(user.metadata_ or {})
        except ValueError as exc:
            raise SupportError("Unknown feature flag.", code="unknown_flag") from exc

    if body.set_plan_id is not None:
        period_end = None
        if body.set_plan_id != FREE_PLAN_ID:
            if body.plan_ends_at is not None:
                if body.plan_ends_at <= now:
                    raise SupportError("plan_ends_at must be in the future.", code="invalid_plan_end")
                period_end = body.plan_ends_at
            elif body.plan_period_days is not None:
                period_end = now + timedelta(days=body.plan_period_days)
        subscription_repo.assign_plan_for_support(
            db,
            user_id=user.id,
            plan_id=body.set_plan_id,
            now=now,
            period_end=period_end,
        )
        if body.set_plan_id != FREE_PLAN_ID:
            trial_service.consume_trial_on_purchase(db, user, when=now)

    user.metadata_ = meta
    db.commit()
    db.refresh(user)

    me = me_service.build_me_response(db, user)
    raw_max = meta.get("support_max_chapter")
    support_max = raw_max if isinstance(raw_max, int) else None
    return SupportUserEntitlementsResponse(
        user_id=str(user.id),
        phone=user.phone,
        support_features=support_feature_list(user),
        support_max_chapter=support_max,
        trial_ends_at=user.trial_ends_at,
        features=me.features,
        max_chapter=me.max_chapter,
        plan_id=me.plan.id,
        feature_flag_bitset=int(meta.get(METADATA_BITSET_KEY) or 0),
        flags=decode_named(int(meta.get(METADATA_BITSET_KEY) or 0)),
    )


def support_api_enabled() -> bool:
    return bool(get_settings().support_api_secret.strip())