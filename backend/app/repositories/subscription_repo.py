from __future__ import annotations

import uuid
from datetime import UTC, datetime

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