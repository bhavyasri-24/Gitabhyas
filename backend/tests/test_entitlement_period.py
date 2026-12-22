import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

from app.db.models.subscription import Subscription
from app.db.models.user import User
from app.repositories.subscription_repo import FREE_PLAN_ID
from app.services import entitlement_service


def test_expired_paid_period_treated_as_free(monkeypatch) -> None:
    user = User(id=uuid.uuid4(), phone="+919999999999", display_locale="te")
    sub = Subscription(
        user_id=user.id,
        plan_id="PRO",
        status="active",
        current_period_end=datetime.now(UTC) - timedelta(days=1),
    )
    db = MagicMock()
    monkeypatch.setattr(db, "commit", lambda: None)
    get_calls = {"n": 0}

    def get_sub(_db, _uid):
        get_calls["n"] += 1
        return sub

    monkeypatch.setattr(
        entitlement_service.subscription_repo,
        "get_active_for_user",
        get_sub,
    )
    def mock_plan(_db, pid: str):
        return MagicMock(
            id=pid,
            name="Free" if pid == FREE_PLAN_ID else "Pro",
            max_chapter=5 if pid == FREE_PLAN_ID else 18,
            confusion_teaser_pct=0,
        )

    monkeypatch.setattr(entitlement_service.plan_repo, "get_plan_by_id", mock_plan)
    monkeypatch.setattr(
        entitlement_service.plan_repo,
        "list_feature_ids_for_plan",
        lambda _db, pid: [],
    )
    ent = entitlement_service.resolve_for_user(db, user)
    assert ent.plan_id == FREE_PLAN_ID
    assert ent.max_chapter == 5
    assert sub.plan_id == FREE_PLAN_ID