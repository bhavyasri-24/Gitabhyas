from datetime import datetime
from typing import Literal

from pydantic import BaseModel

CheckoutPlanId = Literal["PLUS", "PRO", "PREMIUM"]


class CheckoutRequest(BaseModel):
    plan_id: CheckoutPlanId


class CheckoutResponse(BaseModel):
    order_id: str
    checkout_url: str
    expires_at: datetime
    plan_id: str


class OrderStatusResponse(BaseModel):
    order_id: str
    status: str
    plan_id: str | None = None
    amount_inr: int
    paid_at: datetime | None = None


class WebhookAckResponse(BaseModel):
    ok: bool = True


class SubscriptionCancelResponse(BaseModel):
    plan_id: str
    access_ends_at: datetime | None
    cancel_at_period_end: bool
    canceled_at: datetime | None