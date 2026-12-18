from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.db.models.user import User
from app.repositories import plan_repo, subscription_repo
from app.repositories.subscription_repo import FREE_PLAN_ID

# Trial unlocks exam modes on chapters 1–5 only (not ALL_CHAPTERS). See PROJECT_HANDOFF §1.9.
TRIAL_FEATURE_IDS: frozenset[str] = frozenset({"UVACHA", "NUMBERING", "CONFUSION"})
TRIAL_ORDER: tuple[str, ...] = ("UVACHA", "NUMBERING", "CONFUSION")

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
    trial_active, trial_ends_at = trial_status(user, now=now)
    at = now if now is not None else datetime.now(UTC)

    subscription = subscription_repo.get_active_for_user(db, user.id)
    plan_id = subscription.plan_id if subscription else FREE_PLAN_ID
    if (
        subscription
        and subscription.plan_id != FREE_PLAN_ID
        and subscription.current_period_end is not None
        and subscription.current_period_end <= at
    ):
        plan_id = FREE_PLAN_ID

    plan = plan_repo.get_plan_by_id(db, plan_id)
    if plan is None:
        plan_features = plan_repo.list_feature_ids_for_plan(db, FREE_PLAN_ID)
        return ResolvedEntitlements(
            plan_id=FREE_PLAN_ID,
            plan_name=FREE_FALLBACK_NAME,
            max_chapter=FREE_FALLBACK_MAX_CHAPTER,
            features=merge_plan_and_trial_features(plan_features, trial_active=trial_active),
            confusion_teaser_pct=effective_confusion_teaser_pct(0, trial_active=trial_active),
            trial_active=trial_active,
            trial_ends_at=trial_ends_at,
        )

    plan_features = plan_repo.list_feature_ids_for_plan(db, plan.id)
    return ResolvedEntitlements(
        plan_id=plan.id,
        plan_name=plan.name,
        max_chapter=plan.max_chapter,
        features=merge_plan_and_trial_features(plan_features, trial_active=trial_active),
        confusion_teaser_pct=effective_confusion_teaser_pct(
            plan.confusion_teaser_pct,
            trial_active=trial_active,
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