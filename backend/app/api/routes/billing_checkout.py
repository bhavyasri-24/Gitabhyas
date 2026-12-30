import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.billing_errors import http_error_from_billing
from app.api.deps import get_current_user_id, get_db
from app.core.billing_errors import BillingError
from app.schemas.billing import (
    CheckoutRequest,
    CheckoutResponse,
    OrderStatusResponse,
    SubscriptionCancelResponse,
)
from app.services import billing_service

router = APIRouter(prefix="/api/billing", tags=["billing"])


def _client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return None


@router.post("/checkout", response_model=CheckoutResponse)
def checkout(
    body: CheckoutRequest,
    request: Request,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> CheckoutResponse:
    try:
        data = billing_service.create_checkout(
            db,
            user_id=user_id,
            plan_id=body.plan_id,
            ip=_client_ip(request),
        )
    except BillingError as exc:
        raise http_error_from_billing(exc) from exc
    return CheckoutResponse(**data)


@router.get("/orders/{order_id}", response_model=OrderStatusResponse)
def order_status(
    order_id: str,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> OrderStatusResponse:
    try:
        data = billing_service.get_order_status(db, user_id=user_id, order_id=order_id)
    except BillingError as exc:
        raise http_error_from_billing(exc) from exc
    paid_raw = data.get("paid_at")
    paid_dt = None
    if isinstance(paid_raw, str):
        from datetime import datetime

        paid_dt = datetime.fromisoformat(paid_raw.replace("Z", "+00:00"))
    return OrderStatusResponse(
        order_id=data["order_id"],
        status=data["status"],
        plan_id=data.get("plan_id"),
        amount_inr=data["amount_inr"],
        paid_at=paid_dt,
    )


@router.post("/subscription/cancel", response_model=SubscriptionCancelResponse)
def cancel_subscription(
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> SubscriptionCancelResponse:
    try:
        data = billing_service.cancel_subscription_at_period_end(db, user_id=user_id)
    except BillingError as exc:
        raise http_error_from_billing(exc) from exc
    return SubscriptionCancelResponse(**data)


@router.post("/subscription/reactivate", response_model=SubscriptionCancelResponse)
def reactivate_subscription(
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> SubscriptionCancelResponse:
    try:
        data = billing_service.reactivate_subscription_renewal(db, user_id=user_id)
    except BillingError as exc:
        raise http_error_from_billing(exc) from exc
    return SubscriptionCancelResponse(**data)