import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock, patch

import pytest

from app.core.billing_errors import BillingError
from app.db.models.subscription import Subscription
from app.services import billing_service


def test_checkout_rejects_downgrade_from_premium_to_plus(monkeypatch) -> None:
    user_id = uuid.uuid4()
    now = datetime.now(UTC)
    sub = Subscription(
        user_id=user_id,
        plan_id="PREMIUM",
        status="active",
        current_period_end=now + timedelta(days=10),
    )
    db = MagicMock()

    settings = MagicMock(
        cashfree_enabled=True,
        billing_checkout_rate_per_user_hour=10,
        billing_checkout_rate_per_ip_hour=30,
    )
    monkeypatch.setattr(billing_service, "get_settings", lambda: settings)
    monkeypatch.setattr(billing_service.plan_repo, "get_plan_by_id", lambda _db, pid: MagicMock(id=pid))
    monkeypatch.setattr(billing_service.user_repo, "get_by_id", lambda _db, _uid: MagicMock())
    monkeypatch.setattr(billing_service.redis_adapter, "check_checkout_allowed", lambda **_: (True, None))
    monkeypatch.setattr(billing_service, "_active_paid_subscription", lambda _db, _uid, now=None: sub)

    with pytest.raises(BillingError) as exc:
        billing_service.create_checkout(db, user_id=user_id, plan_id="PLUS", ip="127.0.0.1")
    assert exc.value.code == "plan_downgrade_not_allowed"