from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import not_deleted_clause
from app.db.models.payment import Payment

GATEWAY_CASHFREE = "cashfree"
STATUS_PENDING = "pending"
STATUS_SUCCEEDED = "succeeded"
STATUS_FAILED = "failed"
STATUS_EXPIRED = "expired"
STATUS_NEEDS_REVIEW = "needs_review"


def create_pending(
    db: Session,
    *,
    user_id: uuid.UUID,
    plan_id: str,
    amount_inr: int,
    gateway_order_id: str,
    metadata: dict[str, Any] | None = None,
) -> Payment:
    payment = Payment(
        user_id=user_id,
        plan_id=plan_id,
        amount_inr=amount_inr,
        currency="INR",
        status=STATUS_PENDING,
        gateway=GATEWAY_CASHFREE,
        gateway_order_id=gateway_order_id,
        metadata_=metadata or {},
    )
    db.add(payment)
    db.flush()
    return payment


def get_by_gateway_order_id(db: Session, order_id: str) -> Payment | None:
    stmt = select(Payment).where(
        Payment.gateway_order_id == order_id,
        not_deleted_clause(Payment),
    )
    return db.scalars(stmt).first()


def get_by_gateway_payment_id(db: Session, cf_payment_id: str) -> Payment | None:
    stmt = select(Payment).where(
        Payment.gateway_payment_id == cf_payment_id,
        not_deleted_clause(Payment),
    )
    return db.scalars(stmt).first()


def update_status(
    db: Session,
    payment: Payment,
    *,
    status: str,
    gateway_payment_id: str | None = None,
    paid_at: datetime | None = None,
    failure_code: str | None = None,
    failure_message: str | None = None,
    subscription_id: uuid.UUID | None = None,
    metadata_patch: dict[str, Any] | None = None,
) -> None:
    payment.status = status
    if gateway_payment_id is not None:
        payment.gateway_payment_id = gateway_payment_id
    if paid_at is not None:
        payment.paid_at = paid_at
    if failure_code is not None:
        payment.failure_code = failure_code
    if failure_message is not None:
        payment.failure_message = failure_message
    if subscription_id is not None:
        payment.subscription_id = subscription_id
    if metadata_patch:
        meta = dict(payment.metadata_ or {})
        meta.update(metadata_patch)
        payment.metadata_ = meta