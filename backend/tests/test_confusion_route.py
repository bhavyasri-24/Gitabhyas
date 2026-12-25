import uuid

from fastapi.testclient import TestClient

from app.api import deps
from app.main import app
from app.services.entitlement_service import ResolvedEntitlements

client = TestClient(app)


def _confusion_entitlements() -> ResolvedEntitlements:
    return ResolvedEntitlements(
        plan_id="PRO",
        plan_name="Pro",
        max_chapter=5,
        features=("CONFUSION",),
        confusion_teaser_pct=0,
        trial_active=False,
        trial_ends_at=None,
    )


def test_confusion_show_requires_auth() -> None:
    response = client.post("/api/confusion/show", json={"anchor_verse_order": 1})
    assert response.status_code == 401


def test_confusion_show_forbidden_without_feature(monkeypatch) -> None:
    user_id = uuid.uuid4()
    app.dependency_overrides[deps.get_current_user_id] = lambda: user_id

    def fake_resolve(_db, uid: uuid.UUID, **_kwargs):
        assert uid == user_id
        return ResolvedEntitlements(
            plan_id="FREE",
            plan_name="Free",
            max_chapter=5,
            features=(),
            confusion_teaser_pct=0,
            trial_active=False,
            trial_ends_at=None,
        )

    monkeypatch.setattr("app.api.deps_entitlements.entitlement_service.resolve_for_user_id", fake_resolve)
    try:
        response = client.post(
            "/api/confusion/show",
            json={"anchor_verse_order": 1},
            headers={"Authorization": "Bearer t"},
        )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 403


def test_confusion_show_ok(monkeypatch) -> None:
    user_id = uuid.uuid4()
    app.dependency_overrides[deps.get_current_user_id] = lambda: user_id
    ent = _confusion_entitlements()

    monkeypatch.setattr(
        "app.api.deps_entitlements.entitlement_service.resolve_for_user_id",
        lambda _db, uid, **_kwargs: ent if uid == user_id else None,
    )
    try:
        response = client.post(
            "/api/confusion/show",
            json={"anchor_verse_order": 1},
            headers={"Authorization": "Bearer t"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["show_confusion_panel"] is True
    assert len(body["confusion_group_verse_orders"]) == 2
    assert len(body["window_verse_orders"]) == 5


def test_confusion_show_forbidden_anchor_beyond_max_chapter(monkeypatch) -> None:
    from app.services import gita_corpus_service

    user_id = uuid.uuid4()
    app.dependency_overrides[deps.get_current_user_id] = lambda: user_id
    ent = ResolvedEntitlements(
        plan_id="PRO",
        plan_name="Pro",
        max_chapter=5,
        features=("CONFUSION",),
        confusion_teaser_pct=0,
        trial_active=False,
        trial_ends_at=None,
    )
    monkeypatch.setattr(
        "app.api.deps_entitlements.entitlement_service.resolve_for_user_id",
        lambda _db, uid, **_kwargs: ent if uid == user_id else None,
    )
    beyond = gita_corpus_service.ref_to_verse()["18.1"].verse_order
    try:
        response = client.post(
            "/api/confusion/show",
            json={"anchor_verse_order": beyond},
            headers={"Authorization": "Bearer t"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
    assert "chapter access" in response.json()["detail"].lower()