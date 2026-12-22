from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import not_deleted_clause
from app.db.models.subscription import Subscription

FREE_PLAN_ID = "FREE"
# Inactive catalog row only — never assign subscriptions or checkout (see plans.active).
TRIAL_PLAN_ID = "TRIAL"
SUBSCRIPTION_STATUS_ACTIVE = "active"


def paid_period_active(sub: Subscription, *, now: datetime) -> bool:
    if sub.plan_id == FREE_PLAN_ID or sub.status != SUBSCRIPTION_STATUS_ACTIVE:
        return False
    if sub.current_period_end is None:
        return True
    return sub.current_period_end > now


def sync_expired_paid_to_free(db: Session, sub: Subscription, *, now: datetime) -> bool:
    """
    Persist FREE when a paid period has ended (subscriptions.plan_id, not only entitlements).
  """
    if not paid_period_active(sub, now=now) and sub.plan_id != FREE_PLAN_ID:
        if sub.current_period_end is not None and sub.current_period_end <= now:
            sub.plan_id = FREE_PLAN_ID
            sub.current_period_start = None
            sub.current_period_end = None
            sub.cancel_at_period_end = False
            db.flush()
            return True
    return False


def cancel_subscription_at_period_end(
    db: Session,
    *,
    user_id: uuid.UUID,
    now: datetime,
) -> Subscription:
    sub = get_active_for_user(db, user_id)
    if sub is None or sub.plan_id == FREE_PLAN_ID:
        raise ValueError("no_paid_subscription")
    if not paid_period_active(sub, now=now):
        raise ValueError("subscription_not_active")
    if sub.cancel_at_period_end:
        return sub
    sub.cancel_at_period_end = True
    sub.canceled_at = now
    db.flush()
    return sub


def get_active_for_user(db: Session, user_id: uuid.UUID) -> Subscription | None:
    """Current paid/free membership row for entitlements (latest active if multiple)."""
    stmt = (
        select(Subscription)
        .where(
            Subscription.user_id == user_id,
            Subscription.status == SUBSCRIPTION_STATUS_ACTIVE,
            not_deleted_clause(Subscription),
        )
        .order_by(Subscription.updated_at.desc())
    )
    return db.scalars(stmt).first()


def has_active_free_subscription(db: Session, user_id: uuid.UUID) -> bool:
    stmt = select(Subscription).where(
        Subscription.user_id == user_id,
        Subscription.plan_id == FREE_PLAN_ID,
        Subscription.status == "active",
        not_deleted_clause(Subscription),
    )
    return db.scalars(stmt).first() is not None


def upgrade_active_subscription(
    db: Session,
    *,
    user_id: uuid.UUID,
    plan_id: str,
    paid_at: datetime,
    period_days: int,
) -> Subscription:
    period_end = paid_at + timedelta(days=period_days)
    sub = get_active_for_user(db, user_id)
    if sub is None:
        sub = Subscription(
            user_id=user_id,
            plan_id=plan_id,
            status=SUBSCRIPTION_STATUS_ACTIVE,
            current_period_start=paid_at,
            current_period_end=period_end,
        )
        db.add(sub)
    else:
        sub.plan_id = plan_id
        sub.status = SUBSCRIPTION_STATUS_ACTIVE
        sub.current_period_start = paid_at
        sub.current_period_end = period_end
        sub.cancel_at_period_end = False
        sub.canceled_at = None
    db.flush()
    return sub


def assign_plan_for_support(
    db: Session,
    *,
    user_id: uuid.UUID,
    plan_id: str,
    now: datetime,
    period_end: datetime | None,
) -> Subscription:
    """Set subscriptions.plan_id without a payment (support). period_end None = open-ended paid."""
    sub = get_active_for_user(db, user_id)
    if sub is None:
        sub = Subscription(
            user_id=user_id,
            plan_id=plan_id,
            status=SUBSCRIPTION_STATUS_ACTIVE,
            current_period_start=now if plan_id != FREE_PLAN_ID else now,
            current_period_end=None if plan_id == FREE_PLAN_ID else period_end,
        )
        db.add(sub)
    else:
        sub.plan_id = plan_id
        sub.status = SUBSCRIPTION_STATUS_ACTIVE
        sub.cancel_at_period_end = False
        sub.canceled_at = None
        if plan_id == FREE_PLAN_ID:
            sub.current_period_start = None
            sub.current_period_end = None
        else:
            sub.current_period_start = now
            sub.current_period_end = period_end
    db.flush()
    return sub


def create_free_subscription(db: Session, user_id: uuid.UUID) -> Subscription:
    sub = Subscription(
        user_id=user_id,
        plan_id=FREE_PLAN_ID,
        status="active",
        current_period_start=datetime.now(UTC),
    )
    db.add(sub)
    db.flush()
    return sub