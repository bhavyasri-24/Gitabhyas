from __future__ import annotations

import base64
import hashlib
import hmac
import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from app.config import get_settings
from app.core.billing_errors import CashfreeError, WebhookSignatureError

logger = logging.getLogger("gitabhyas.cashfree")


@dataclass(frozen=True)
class CashfreeCreateOrderResult:
    order_id: str
    payment_session_id: str
    checkout_url: str
    expires_at: datetime


@dataclass(frozen=True)
class CashfreeOrderStatus:
    order_id: str
    order_status: str
    order_amount: float
    order_currency: str
    cf_payment_id: str | None
    payment_status: str | None
    raw: dict[str, Any]


def _base_url() -> str:
    settings = get_settings()
    if settings.cashfree_env.lower() == "production":
        return "https://api.cashfree.com/pg"
    return "https://sandbox.cashfree.com/pg"


def _checkout_base() -> str:
    settings = get_settings()
    if settings.cashfree_env.lower() == "production":
        return "https://payments.cashfree.com/order"
    return "https://payments-test.cashfree.com/order"


def _headers() -> dict[str, str]:
    settings = get_settings()
    return {
        "x-client-id": settings.cashfree_client_id,
        "x-client-secret": settings.cashfree_client_secret,
        "x-api-version": settings.cashfree_api_version,
        "Content-Type": "application/json",
    }


def verify_webhook_signature(
    *,
    signature: str | None,
    raw_body: bytes,
    timestamp: str | None,
) -> None:
    if not signature or not timestamp:
        raise WebhookSignatureError("Missing webhook signature headers.")
    settings = get_settings()
    secret = settings.cashfree_client_secret
    if not secret:
        raise WebhookSignatureError("Cashfree secret not configured.")
    signed_payload = timestamp.encode("utf-8") + raw_body
    expected = base64.b64encode(
        hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).digest()
    ).decode("utf-8")
    if not hmac.compare_digest(expected, signature):
        raise WebhookSignatureError()


def _cashfree_customer_id(user_id: str) -> str:
    compact = "".join(ch for ch in user_id if ch.isalnum())
    return f"u{compact}"[:50]


def create_order(
    *,
    order_id: str,
    amount_inr: int,
    customer_id: str,
    customer_phone: str,
    return_url: str,
    notify_url: str | None,
) -> CashfreeCreateOrderResult:
    settings = get_settings()
    if not settings.cashfree_enabled:
        raise CashfreeError("Cashfree is not enabled.")
    expires_at = datetime.now(UTC) + timedelta(minutes=settings.cashfree_order_ttl_minutes)
    expiry_iso = expires_at.strftime("%Y-%m-%dT%H:%M:%S+00:00")
    phone_digits = "".join(ch for ch in customer_phone if ch.isdigit())
    if len(phone_digits) > 10:
        phone_digits = phone_digits[-10:]
    if len(phone_digits) < 10:
        raise CashfreeError("A valid 10-digit mobile number is required for checkout.")

    cf_customer_id = _cashfree_customer_id(customer_id)
    body: dict[str, Any] = {
        "order_id": order_id,
        "order_amount": float(amount_inr),
        "order_currency": "INR",
        "customer_details": {
            "customer_id": cf_customer_id,
            "customer_phone": phone_digits,
            "customer_email": f"{phone_digits}@users.gitabhyas.app",
        },
        "order_meta": {
            "return_url": return_url,
        },
        "order_expiry_time": expiry_iso,
    }
    if notify_url and notify_url.strip().lower().startswith("https://"):
        body["order_meta"]["notify_url"] = notify_url.strip()

    url = f"{_base_url()}/orders"
    headers = _headers()
    last_error = "Payment gateway could not start checkout. Try again."
    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(url, headers=headers, json=body)
            if resp.status_code >= 500:
                logger.warning(
                    "Cashfree create order %s (retrying once): %s",
                    resp.status_code,
                    resp.text[:500],
                )
                resp = client.post(url, headers=headers, json=body)
    except httpx.HTTPError as exc:
        logger.exception("Cashfree create order failed")
        raise CashfreeError("Could not reach payment gateway.") from exc

    if resp.status_code >= 400:
        logger.warning("Cashfree create order %s: %s", resp.status_code, resp.text[:500])
        if resp.status_code >= 500:
            raise CashfreeError(last_error)
        raise CashfreeError("Payment gateway rejected order creation.")

    data = resp.json()
    session_id = data.get("payment_session_id")
    if not session_id:
        raise CashfreeError("Payment gateway returned no session.")

    checkout_url = f"{_checkout_base()}/#{session_id}"
    return CashfreeCreateOrderResult(
        order_id=order_id,
        payment_session_id=str(session_id),
        checkout_url=checkout_url,
        expires_at=expires_at,
    )


def get_order(*, order_id: str) -> CashfreeOrderStatus:
    settings = get_settings()
    if not settings.cashfree_enabled:
        raise CashfreeError("Cashfree is not enabled.")
    url = f"{_base_url()}/orders/{order_id}"
    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.get(url, headers=_headers())
    except httpx.HTTPError as exc:
        logger.exception("Cashfree get order failed")
        raise CashfreeError("Could not reach payment gateway.") from exc

    if resp.status_code >= 400:
        logger.warning("Cashfree get order %s: %s", resp.status_code, resp.text[:500])
        raise CashfreeError("Payment gateway could not fetch order.")

    data = resp.json()
    payments = data.get("payments") or []
    cf_payment_id: str | None = None
    payment_status: str | None = None
    if payments and isinstance(payments, list):
        latest = payments[-1] if payments else {}
        if isinstance(latest, dict):
            pid = latest.get("cf_payment_id")
            cf_payment_id = str(pid) if pid is not None else None
            payment_status = latest.get("payment_status")

    return CashfreeOrderStatus(
        order_id=str(data.get("order_id") or order_id),
        order_status=str(data.get("order_status") or ""),
        order_amount=float(data.get("order_amount") or 0),
        order_currency=str(data.get("order_currency") or "INR"),
        cf_payment_id=cf_payment_id,
        payment_status=payment_status,
        raw=data,
    )