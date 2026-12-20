"""Checkpoint 1: repository read helpers for /api/me (imports + plan repo API)."""

from app.repositories import plan_repo, subscription_repo, user_repo
from app.services import entitlement_service


def test_me_repo_modules_expose_read_helpers() -> None:
    assert hasattr(user_repo, "get_by_id")
    assert hasattr(subscription_repo, "get_active_for_user")
    assert hasattr(subscription_repo, "create_free_subscription")
    assert hasattr(plan_repo, "get_plan_by_id")
    assert hasattr(plan_repo, "list_feature_ids_for_plan")
    assert hasattr(entitlement_service, "resolve_for_user")