from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import not_deleted_clause
from app.db.models.subscription import Subscription

FREE_PLAN_ID = "FREE"
SUBSCRIPTION_STATUS_ACTIVE = "active"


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