import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

import pytest

from app.db.models.subscription import Subscription
from app.db.models.user import User
from app.repositories import subscription_repo
from app.repositories.subscription_repo import FREE_PLAN_ID
from app.services import billing_service, trial_service


def test_sync_expired_paid_to_free_rewrites_plan_id() -> None:
    now = datetime.now(UTC)
    sub = Subscription(
        user_id=uuid.uuid4(),
        plan_id="PRO",
        status="active",
        current_period_end=now - timedelta(days=1),
    )
    db = MagicMock()
    assert subscription_repo.sync_expired_paid_to_free(db, sub, now=now) is True
    assert sub.plan_id == FREE_PLAN_ID
    assert sub.current_period_end is None


def test_cancel_subscription_at_period_end_records_time(monkeypatch) -> None:
    now = datetime.now(UTC)
    user_id = uuid.uuid4()
    sub = Subscription(
        user_id=user_id,
        plan_id="PRO",
        status="active",
        current_period_end=now + timedelta(days=10),
    )
    db = MagicMock()
    monkeypatch.setattr(subscription_repo, "get_active_for_user", lambda _db, _uid: sub)

    out = subscription_repo.cancel_subscription_at_period_end(db, user_id=user_id, now=now)
    assert out.cancel_at_period_end is True
    assert out.canceled_at == now
    assert out.plan_id == "PRO"


def test_consume_trial_on_purchase_ends_trial_and_marks_used() -> None:
    now = datetime.now(UTC)
    user = User(
        phone="+919999999999",
        trial_started_at=now - timedelta(days=1),
        trial_ends_at=now + timedelta(days=2),
    )
    db = MagicMock()
    trial_service.consume_trial_on_purchase(db, user, when=now)
    assert user.trial_started_at is not None
    assert user.trial_ends_at == now


def test_consume_trial_on_purchase_without_prior_trial_blocks_future() -> None:
    now = datetime.now(UTC)
    user = User(phone="+919999999999")
    db = MagicMock()
    trial_service.consume_trial_on_purchase(db, user, when=now)
    assert user.trial_started_at == now
    assert user.trial_ends_at == now


def test_cancel_billing_service_commits(monkeypatch) -> None:
    user_id = uuid.uuid4()
    now = datetime.now(UTC)
    sub = Subscription(
        user_id=user_id,
        plan_id="PLUS",
        status="active",
        current_period_end=now + timedelta(days=5),
        cancel_at_period_end=True,
        canceled_at=now,
    )
    db = MagicMock()
    monkeypatch.setattr(
        billing_service.subscription_repo,
        "cancel_subscription_at_period_end",
        lambda _db, *, user_id, now: sub,
    )
    committed = []
    monkeypatch.setattr(db, "commit", lambda: committed.append(True))
    data = billing_service.cancel_subscription_at_period_end(db, user_id=user_id)
    assert committed
    assert data["plan_id"] == "PLUS"
    assert data["cancel_at_period_end"] is True


def test_cancel_billing_service_no_paid_raises(monkeypatch) -> None:
    db = MagicMock()

    def raise_no_paid(*_args, **_kwargs):
        raise ValueError("no_paid_subscription")

    monkeypatch.setattr(
        billing_service.subscription_repo,
        "cancel_subscription_at_period_end",
        raise_no_paid,
    )
    from app.core.billing_errors import BillingError

    with pytest.raises(BillingError) as exc:
        billing_service.cancel_subscription_at_period_end(db, user_id=uuid.uuid4())
    assert exc.value.code == "no_paid_subscription"