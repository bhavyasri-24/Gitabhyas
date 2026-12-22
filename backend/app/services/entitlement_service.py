from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.db.models.user import User
from app.repositories import plan_repo, subscription_repo
from app.repositories.subscription_repo import FREE_PLAN_ID

# Runtime trial: users.trial_* on FREE plan; mirrors inactive plans.id=TRIAL plan_features row.
# Chapter cap stays at FREE max_chapter (5); confusion show/API filter by max_chapter.
TRIAL_FEATURE_IDS: frozenset[str] = frozenset({"UVACHA", "NUMBERING", "CONFUSION"})
TRIAL_ORDER: tuple[str, ...] = ("UVACHA", "NUMBERING", "CONFUSION")

SUPPORT_FEATURE_IDS: frozenset[str] = frozenset(
    {"ALL_CHAPTERS", "UVACHA", "NUMBERING", "CONFUSION"},
)

FREE_FALLBACK_NAME = "Free"
FREE_FALLBACK_MAX_CHAPTER = 5


@dataclass(frozen=True)
class ResolvedEntitlements:
    plan_id: str
    plan_name: str
    max_chapter: int
    features: tuple[str, ...]
    confusion_teaser_pct: int
    trial_active: bool
    trial_ends_at: datetime | None


def trial_status(user: User, *, now: datetime | None = None) -> tuple[bool, datetime | None]:
    """True when now is before users.trial_ends_at."""
    if user.trial_ends_at is None:
        return False, None
    at = now if now is not None else datetime.now(UTC)
    return user.trial_ends_at > at, user.trial_ends_at


def merge_plan_and_trial_features(
    plan_feature_ids: list[str],
    *,
    trial_active: bool,
) -> tuple[str, ...]:
    seen: set[str] = set()
    ordered: list[str] = []
    for fid in plan_feature_ids:
        if fid not in seen:
            seen.add(fid)
            ordered.append(fid)
    if trial_active:
        for fid in TRIAL_ORDER:
            if fid not in seen:
                seen.add(fid)
                ordered.append(fid)
    return tuple(ordered)


def support_feature_list(user: User) -> list[str]:
    """Feature ids granted via support API (users.metadata.support_features)."""
    raw = (user.metadata_ or {}).get("support_features")
    if not isinstance(raw, list):
        return []
    out: list[str] = []
    for item in raw:
        if isinstance(item, str) and item in SUPPORT_FEATURE_IDS and item not in out:
            out.append(item)
    return out


def merge_support_features(base: tuple[str, ...], user: User) -> tuple[str, ...]:
    extra = support_feature_list(user)
    if not extra:
        return base
    seen = set(base)
    ordered = list(base)
    for fid in extra:
        if fid not in seen:
            seen.add(fid)
            ordered.append(fid)
    return tuple(ordered)


def effective_max_chapter(plan_max: int, features: tuple[str, ...], user: User) -> int:
    chapter_cap = plan_max
    raw = (user.metadata_ or {}).get("support_max_chapter")
    if isinstance(raw, int):
        chapter_cap = max(chapter_cap, min(18, max(1, raw)))
    if "ALL_CHAPTERS" in features:
        chapter_cap = 18
    return chapter_cap


def effective_confusion_teaser_pct(plan_teaser_pct: int, *, trial_active: bool) -> int:
    """Full confusion access during trial; otherwise plan row drives teaser mix."""
    if trial_active:
        return 0
    return plan_teaser_pct


def resolve_for_user(
    db: Session,
    user: User,
    *,
    now: datetime | None = None,
) -> ResolvedEntitlements:
    """
    Effective plan + features for gates and /api/me.

    features = plan_features(active subscription) ∪ trial bundle if trial active.
    maxChapter = subscribed plan.max_chapter (trial does not raise chapter cap).
    """
    at = now if now is not None else datetime.now(UTC)
    trial_active, trial_ends_at = trial_status(user, now=now)

    subscription = subscription_repo.get_active_for_user(db, user.id)
    if subscription and subscription_repo.sync_expired_paid_to_free(db, subscription, now=at):
        db.commit()
        subscription = subscription_repo.get_active_for_user(db, user.id)

    paid_subscription_active = (
        subscription is not None
        and subscription_repo.paid_period_active(subscription, now=at)
    )
    plan_id = (
        subscription.plan_id
        if subscription and paid_subscription_active
        else FREE_PLAN_ID
    )

    plan = plan_repo.get_plan_by_id(db, plan_id)
    if plan is None:
        plan_features = plan_repo.list_feature_ids_for_plan(db, FREE_PLAN_ID)
        trial_for_features = trial_active and not paid_subscription_active
        features = merge_plan_and_trial_features(
            plan_features,
            trial_active=trial_for_features,
        )
        features = merge_support_features(features, user)
        max_chapter = effective_max_chapter(FREE_FALLBACK_MAX_CHAPTER, features, user)
        return ResolvedEntitlements(
            plan_id=FREE_PLAN_ID,
            plan_name=FREE_FALLBACK_NAME,
            max_chapter=max_chapter,
            features=features,
            confusion_teaser_pct=effective_confusion_teaser_pct(
                0,
                trial_active=trial_for_features,
            ),
            trial_active=trial_active,
            trial_ends_at=trial_ends_at,
        )

    plan_features = plan_repo.list_feature_ids_for_plan(db, plan.id)
    trial_for_features = trial_active and not paid_subscription_active
    features = merge_plan_and_trial_features(plan_features, trial_active=trial_for_features)
    features = merge_support_features(features, user)
    max_chapter = effective_max_chapter(plan.max_chapter, features, user)
    return ResolvedEntitlements(
        plan_id=plan.id,
        plan_name=plan.name,
        max_chapter=max_chapter,
        features=features,
        confusion_teaser_pct=effective_confusion_teaser_pct(
            plan.confusion_teaser_pct,
            trial_active=trial_for_features,
        ),
        trial_active=trial_active,
        trial_ends_at=trial_ends_at,
    )


def has_feature(resolved: ResolvedEntitlements, feature_id: str) -> bool:
    return feature_id in resolved.features


def resolve_for_user_id(
    db: Session,
    user_id: uuid.UUID,
    *,
    user: User | None = None,
    now: datetime | None = None,
) -> ResolvedEntitlements | None:
    """Convenience when caller may already have loaded the user row."""
    from app.repositories import user_repo

    row = user if user is not None else user_repo.get_by_id(db, user_id)
    if row is None:
        return None
    return resolve_for_user(db, row, now=now)