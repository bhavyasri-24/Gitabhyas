from __future__ import annotations

import json
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from app.adapters import cashfree as cashfree_adapter
from app.adapters import redis as redis_adapter
from app.config import get_settings
from app.core.billing_errors import BillingError, BillingRateLimitedError, CashfreeError
from app.repositories import payment_repo, plan_repo, user_repo
from app.repositories.payment_repo import (
    STATUS_EXPIRED,
    STATUS_FAILED,
    STATUS_NEEDS_REVIEW,
    STATUS_PENDING,
    STATUS_SUCCEEDED,
)
from app.db.models.subscription import Subscription
from app.repositories import subscription_repo
from app.repositories.subscription_repo import FREE_PLAN_ID, upgrade_active_subscription
from app.services import trial_service

logger = logging.getLogger("gitabhyas.billing")

PAID_PLAN_IDS: frozenset[str] = frozenset({"PLUS", "PRO", "PREMIUM"})
PLAN_TIER: dict[str, int] = {"PLUS": 1, "PRO": 2, "PREMIUM": 3}


def _paid_at_from_cf(cf_status: cashfree_adapter.CashfreeOrderStatus) -> datetime:
    return datetime.now(UTC)


def _parse_webhook(raw_body: bytes) -> dict[str, Any]:
    try:
        data = json.loads(raw_body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise BillingError("Invalid webhook JSON.") from exc
    if not isinstance(data, dict):
        raise BillingError("Invalid webhook payload.")
    return data


def _extract_order_and_payment(event: dict[str, Any]) -> tuple[str | None, str | None, str | None]:
    payload = event.get("data")
    if not isinstance(payload, dict):
        return None, None, None
    order = payload.get("order")
    payment = payload.get("payment")
    order_id = order.get("order_id") if isinstance(order, dict) else None
    cf_payment_id = None
    payment_status = None
    if isinstance(payment, dict):
        pid = payment.get("cf_payment_id")
        cf_payment_id = str(pid) if pid is not None else None
        payment_status = payment.get("payment_status")
    return (
        str(order_id) if order_id else None,
        cf_payment_id,
        str(payment_status) if payment_status else None,
    )


def _active_paid_subscription(
    db: Session,
    user_id: uuid.UUID,
    *,
    now: datetime | None = None,
) -> Subscription | None:
    at = now or datetime.now(UTC)
    sub = subscription_repo.get_active_for_user(db, user_id)
    if sub is None or sub.plan_id == FREE_PLAN_ID:
        return None
    if subscription_repo.paid_period_active(sub, now=at):
        return sub
    return None


def _user_has_active_paid_plan(
    db: Session,
    user_id: uuid.UUID,
    plan_id: str,
    *,
    now: datetime | None = None,
) -> bool:
    sub = _active_paid_subscription(db, user_id, now=now)
    return sub is not None and sub.plan_id == plan_id


def create_checkout(
    db: Session,
    *,
    user_id: uuid.UUID,
    plan_id: str,
    ip: str | None,
) -> dict[str, Any]:
    settings = get_settings()
    if not settings.cashfree_enabled:
        raise BillingError("Billing is not enabled.", code="billing_disabled", status_code=503)
    if plan_id not in PAID_PLAN_IDS:
        raise BillingError("Invalid plan.", code="invalid_plan")
    plan = plan_repo.get_plan_by_id(db, plan_id)
    if plan is None:
        raise BillingError("Plan not available.", code="invalid_plan")
    user = user_repo.get_by_id(db, user_id)
    if user is None:
        raise BillingError("User not found.", code="user_not_found", status_code=401)

    allowed, msg = redis_adapter.check_checkout_allowed(
        user_id=user_id,
        ip=ip or "",
        max_per_user_hour=settings.billing_checkout_rate_per_user_hour,
        max_per_ip_hour=settings.billing_checkout_rate_per_ip_hour,
    )
    if not allowed:
        raise BillingRateLimitedError(msg or "Rate limited.")

    now = datetime.now(UTC)
    active = _active_paid_subscription(db, user_id, now=now)
    if active is not None:
        current = active.plan_id
        if plan_id == current:
            raise BillingError(
                "You already have this plan active through your current billing period.",
                code="plan_already_active",
                status_code=409,
            )
        current_tier = PLAN_TIER.get(current, 0)
        target_tier = PLAN_TIER.get(plan_id, 0)
        if target_tier <= current_tier:
            raise BillingError(
                "Your current plan already includes these features. Choose a higher plan to upgrade, "
                "or cancel renewal in Profile if you want to stop after this period.",
                code="plan_downgrade_not_allowed",
                status_code=409,
            )

    order_id = f"gb_{user_id.hex[:8]}_{uuid.uuid4().hex[:12]}"
    meta = {
        "plan_id": plan_id,
        "expires_at": None,
    }
    payment = payment_repo.create_pending(
        db,
        user_id=user_id,
        plan_id=plan_id,
        amount_inr=plan.price_inr_month,
        gateway_order_id=order_id,
        metadata=meta,
    )

    return_url = settings.cashfree_return_url
    if "?" in return_url:
        return_url = f"{return_url}&order_id={order_id}"
    else:
        return_url = f"{return_url}?order_id={order_id}"

    notify_url = settings.cashfree_notify_url or None
    try:
        cf = cashfree_adapter.create_order(
            order_id=order_id,
            amount_inr=plan.price_inr_month,
            customer_id=str(user_id),
            customer_phone=user.phone,
            return_url=return_url,
            notify_url=notify_url,
        )
    except CashfreeError:
        payment_repo.update_status(db, payment, status=STATUS_FAILED, failure_message="create_order")
        db.commit()
        raise

    payment_repo.update_status(
        db,
        payment,
        status=STATUS_PENDING,
        metadata_patch={
            "expires_at": cf.expires_at.isoformat(),
            "payment_session_id": cf.payment_session_id,
        },
    )
    db.commit()
    return {
        "order_id": order_id,
        "checkout_url": cf.checkout_url,
        "expires_at": cf.expires_at,
        "plan_id": plan_id,
    }


def apply_paid_order(
    db: Session,
    *,
    order_id: str,
    cf_payment_id: str | None,
    paid_at: datetime | None = None,
) -> bool:
    """Reconcile with Cashfree GET Order and upgrade subscription. Returns True if newly applied."""
    payment = payment_repo.get_by_gateway_order_id(db, order_id)
    if payment is None:
        logger.warning("apply_paid_order unknown order_id=%s", order_id)
        return False

    if payment.status == STATUS_SUCCEEDED:
        return False

    if cf_payment_id:
        existing = payment_repo.get_by_gateway_payment_id(db, cf_payment_id)
        if existing and existing.id != payment.id and existing.status == STATUS_SUCCEEDED:
            payment_repo.update_status(db, payment, status=STATUS_NEEDS_REVIEW, failure_message="dup_cf_payment_id")
            db.commit()
            return False

    try:
        cf = cashfree_adapter.get_order(order_id=order_id)
    except CashfreeError:
        logger.exception("apply_paid_order get_order failed order_id=%s", order_id)
        return False

    if cf.order_status.upper() != "PAID":
        return False

    plan = plan_repo.get_plan_by_id(db, payment.plan_id or "")
    if plan is None:
        payment_repo.update_status(db, payment, status=STATUS_NEEDS_REVIEW, failure_message="missing_plan")
        db.commit()
        return False

    if cf.order_currency != "INR" or int(cf.order_amount) != plan.price_inr_month:
        payment_repo.update_status(
            db,
            payment,
            status=STATUS_NEEDS_REVIEW,
            failure_message="amount_mismatch",
        )
        db.commit()
        logger.error(
            "amount mismatch order_id=%s expected=%s got=%s",
            order_id,
            plan.price_inr_month,
            cf.order_amount,
        )
        return False

    when = paid_at or _paid_at_from_cf(cf)
    gid = cf_payment_id or cf.cf_payment_id
    settings = get_settings()
    sub = upgrade_active_subscription(
        db,
        user_id=payment.user_id,
        plan_id=plan.id,
        paid_at=when,
        period_days=settings.billing_period_days,
    )
    user = user_repo.get_by_id(db, payment.user_id)
    if user is not None:
        trial_service.consume_trial_on_purchase(db, user, when=when)
    payment_repo.update_status(
        db,
        payment,
        status=STATUS_SUCCEEDED,
        gateway_payment_id=gid,
        paid_at=when,
        subscription_id=sub.id,
    )
    db.commit()
    logger.info("payment succeeded order_id=%s user=%s plan=%s", order_id, payment.user_id, plan.id)
    return True


def record_payment_failure(
    db: Session,
    *,
    order_id: str,
    cf_payment_id: str | None,
    failure_message: str | None,
) -> None:
    payment = payment_repo.get_by_gateway_order_id(db, order_id)
    if payment is None:
        return
    if payment.status == STATUS_SUCCEEDED:
        return
    payment_repo.update_status(
        db,
        payment,
        status=STATUS_FAILED,
        gateway_payment_id=cf_payment_id,
        failure_message=failure_message,
    )
    db.commit()


def apply_cashfree_webhook(
    db: Session,
    *,
    raw_body: bytes,
    signature: str | None,
    timestamp: str | None,
) -> None:
    cashfree_adapter.verify_webhook_signature(
        signature=signature,
        raw_body=raw_body,
        timestamp=timestamp,
    )
    event = _parse_webhook(raw_body)
    event_type = str(event.get("type") or "")
    order_id, cf_payment_id, payment_status = _extract_order_and_payment(event)
    if not order_id:
        logger.warning("webhook without order_id type=%s", event_type)
        return

    upper = event_type.upper()
    if "SUCCESS" in upper or payment_status == "SUCCESS":
        apply_paid_order(db, order_id=order_id, cf_payment_id=cf_payment_id)
        return
    if "FAILED" in upper or payment_status == "FAILED":
        record_payment_failure(
            db,
            order_id=order_id,
            cf_payment_id=cf_payment_id,
            failure_message=payment_status or event_type,
        )


def _maybe_mark_expired(db: Session, payment: Any, cf: cashfree_adapter.CashfreeOrderStatus | None) -> None:
    if payment.status != STATUS_PENDING:
        return
    meta = dict(payment.metadata_ or {})
    expires_raw = meta.get("expires_at")
    if not expires_raw:
        return
    try:
        expires_at = datetime.fromisoformat(str(expires_raw).replace("Z", "+00:00"))
    except ValueError:
        return
    now = datetime.now(UTC)
    if now <= expires_at:
        return
    if cf and cf.order_status.upper() == "PAID":
        return
    payment_repo.update_status(db, payment, status=STATUS_EXPIRED)
    db.commit()


def get_order_status(
    db: Session,
    *,
    user_id: uuid.UUID,
    order_id: str,
    pull_reconcile: bool = True,
) -> dict[str, Any]:
    payment = payment_repo.get_by_gateway_order_id(db, order_id)
    if payment is None or payment.user_id != user_id:
        raise BillingError("Order not found.", code="order_not_found", status_code=404)

    cf: cashfree_adapter.CashfreeOrderStatus | None = None
    if pull_reconcile and get_settings().cashfree_enabled:
        try:
            cf = cashfree_adapter.get_order(order_id=order_id)
        except CashfreeError:
            cf = None

    if pull_reconcile and payment.status == STATUS_PENDING and cf and cf.order_status.upper() == "PAID":
        apply_paid_order(db, order_id=order_id, cf_payment_id=cf.cf_payment_id)
        payment = payment_repo.get_by_gateway_order_id(db, order_id) or payment
    elif payment.status == STATUS_PENDING:
        _maybe_mark_expired(db, payment, cf)

    return {
        "order_id": order_id,
        "status": payment.status,
        "plan_id": payment.plan_id,
        "amount_inr": payment.amount_inr,
        "paid_at": payment.paid_at.isoformat() if payment.paid_at else None,
    }


def reactivate_subscription_renewal(
    db: Session,
    *,
    user_id: uuid.UUID,
) -> dict[str, Any]:
    """Turn monthly renewal back on without a new payment (undo cancel at period end)."""
    now = datetime.now(UTC)
    sub = _active_paid_subscription(db, user_id, now=now)
    if sub is None:
        raise BillingError(
            "No paid subscription to renew.",
            code="no_paid_subscription",
            status_code=404,
        )
    if not sub.cancel_at_period_end:
        raise BillingError(
            "Your plan is already set to renew.",
            code="renewal_already_active",
            status_code=409,
        )
    sub.cancel_at_period_end = False
    sub.canceled_at = None
    db.flush()
    db.commit()
    return {
        "plan_id": sub.plan_id,
        "access_ends_at": sub.current_period_end,
        "cancel_at_period_end": sub.cancel_at_period_end,
        "canceled_at": sub.canceled_at,
    }


def cancel_subscription_at_period_end(
    db: Session,
    *,
    user_id: uuid.UUID,
) -> dict[str, Any]:
    """Stop renewal; paid entitlements continue until current_period_end, then row becomes FREE."""
    now = datetime.now(UTC)
    try:
        sub = subscription_repo.cancel_subscription_at_period_end(db, user_id=user_id, now=now)
    except ValueError as exc:
        code = str(exc)
        if code == "no_paid_subscription":
            raise BillingError(
                "No paid subscription to cancel.",
                code="no_paid_subscription",
                status_code=404,
            ) from exc
        raise BillingError(
            "Subscription is not active.",
            code="subscription_not_active",
            status_code=409,
        ) from exc
    db.commit()
    return {
        "plan_id": sub.plan_id,
        "access_ends_at": sub.current_period_end,
        "cancel_at_period_end": sub.cancel_at_period_end,
        "canceled_at": sub.canceled_at,
    }