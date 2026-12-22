from __future__ import annotations

import base64
import hashlib
import hmac
import json
import uuid
from unittest.mock import MagicMock, patch

import pytest

from app.adapters import cashfree as cashfree_adapter
from app.core.billing_errors import WebhookSignatureError
from app.db.models.payment import Payment
from app.db.models.plan import Plan
from app.repositories.payment_repo import STATUS_PENDING, STATUS_SUCCEEDED
from app.services import billing_service


def test_verify_webhook_signature_valid() -> None:
    secret = "test-secret"
    body = b'{"type":"PAYMENT_SUCCESS"}'
    ts = "1617695238078"
    signed = ts.encode("utf-8") + body
    sig = base64.b64encode(hmac.new(secret.encode(), signed, hashlib.sha256).digest()).decode()
    with patch("app.adapters.cashfree.get_settings") as gs:
        gs.return_value.cashfree_client_secret = secret
        cashfree_adapter.verify_webhook_signature(signature=sig, raw_body=body, timestamp=ts)


def test_verify_webhook_signature_invalid() -> None:
    with patch("app.adapters.cashfree.get_settings") as gs:
        gs.return_value.cashfree_client_secret = "secret"
        with pytest.raises(WebhookSignatureError):
            cashfree_adapter.verify_webhook_signature(
                signature="bad",
                raw_body=b"{}",
                timestamp="1",
            )


def test_apply_paid_order_upgrades_subscription(monkeypatch) -> None:
    user_id = uuid.uuid4()
    order_id = "gb_testorder123"
    payment = Payment(
        user_id=user_id,
        plan_id="PRO",
        amount_inr=50,
        currency="INR",
        status=STATUS_PENDING,
        gateway="cashfree",
        gateway_order_id=order_id,
    )
    plan = Plan(
        id="PRO",
        name="Pro",
        price_inr_month=50,
        max_chapter=18,
        confusion_teaser_pct=15,
        active=True,
        sort_order=0,
    )
    cf_status = cashfree_adapter.CashfreeOrderStatus(
        order_id=order_id,
        order_status="PAID",
        order_amount=50.0,
        order_currency="INR",
        cf_payment_id="cf123",
        payment_status="SUCCESS",
        raw={},
    )

    db = MagicMock()

    monkeypatch.setattr(billing_service.payment_repo, "get_by_gateway_order_id", lambda _db, oid: payment)
    monkeypatch.setattr(billing_service.payment_repo, "get_by_gateway_payment_id", lambda _db, _pid: None)
    monkeypatch.setattr(billing_service.plan_repo, "get_plan_by_id", lambda _db, pid: plan if pid == "PRO" else None)
    monkeypatch.setattr(cashfree_adapter, "get_order", lambda *, order_id: cf_status)
    upgraded = MagicMock()
    monkeypatch.setattr(
        billing_service,
        "upgrade_active_subscription",
        lambda _db, **kwargs: upgraded,
    )
    monkeypatch.setattr(billing_service.user_repo, "get_by_id", lambda _db, _uid: None)
    updated = []
    monkeypatch.setattr(
        billing_service.payment_repo,
        "update_status",
        lambda _db, p, **kw: updated.append(kw),
    )
    committed = []
    monkeypatch.setattr(db, "commit", lambda: committed.append(True))

    assert billing_service.apply_paid_order(db, order_id=order_id, cf_payment_id="cf123") is True
    assert committed
    assert updated[-1]["status"] == STATUS_SUCCEEDED


def test_apply_paid_order_idempotent_when_already_succeeded(monkeypatch) -> None:
    payment = Payment(
        user_id=uuid.uuid4(),
        plan_id="PRO",
        amount_inr=50,
        currency="INR",
        status=STATUS_SUCCEEDED,
        gateway="cashfree",
        gateway_order_id="gb_done",
    )
    db = MagicMock()
    monkeypatch.setattr(
        billing_service.payment_repo,
        "get_by_gateway_order_id",
        lambda _db, _oid: payment,
    )
    assert billing_service.apply_paid_order(db, order_id="gb_done", cf_payment_id="x") is False


def test_apply_cashfree_webhook_success_path(monkeypatch) -> None:
    body = json.dumps(
        {
            "type": "PAYMENT_SUCCESS_WEBHOOK",
            "data": {
                "order": {"order_id": "gb_o1"},
                "payment": {"cf_payment_id": 99, "payment_status": "SUCCESS"},
            },
        }
    ).encode()
    called = []
    monkeypatch.setattr(cashfree_adapter, "verify_webhook_signature", lambda **_: None)
    monkeypatch.setattr(
        billing_service,
        "apply_paid_order",
        lambda _db, *, order_id, cf_payment_id, paid_at=None: called.append(order_id),
    )
    billing_service.apply_cashfree_webhook(
        MagicMock(),
        raw_body=body,
        signature="s",
        timestamp="t",
    )
    assert called == ["gb_o1"]