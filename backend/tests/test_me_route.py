import uuid

from fastapi.testclient import TestClient

from app.api import deps
from app.main import app
from app.schemas.me import (
    MePlanSchema,
    MeProfileSchema,
    MeResponse,
    MeSubscriptionSchema,
    MeTrialSchema,
)

client = TestClient(app)


def _sample_me(user_id: uuid.UUID) -> MeResponse:
    return MeResponse(
        user_id=str(user_id),
        phone="+919876543210",
        display_locale="te",
        plan=MePlanSchema(id="FREE", name="Free"),
        max_chapter=5,
        features=[],
        trial=MeTrialSchema(
            active=False,
            ends_at=None,
            eligible=True,
            used=False,
            self_service_enabled=True,
        ),
        subscription=MeSubscriptionSchema(),
        confusion_teaser_percent=0,
        profile=MeProfileSchema(language="te"),
    )


def test_get_me_requires_bearer() -> None:
    response = client.get("/api/me")
    assert response.status_code == 401


def test_get_me_returns_payload(monkeypatch) -> None:
    user_id = uuid.uuid4()
    expected = _sample_me(user_id)

    app.dependency_overrides[deps.get_current_user_id] = lambda: user_id

    def fake_get_me(_db, uid: uuid.UUID):
        assert uid == user_id
        return expected

    monkeypatch.setattr("app.services.me_service.get_me_for_user_id", fake_get_me)

    try:
        response = client.get("/api/me", headers={"Authorization": "Bearer test-token"})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["user_id"] == str(user_id)
    assert body["plan"]["id"] == "FREE"
    assert body["max_chapter"] == 5
    assert body["features"] == []
    assert body["trial"]["active"] is False


def test_patch_me_profile_requires_bearer() -> None:
    response = client.patch("/api/me/profile", json={"name": "Ada"})
    assert response.status_code == 401


def test_patch_me_profile_returns_payload(monkeypatch) -> None:
    user_id = uuid.uuid4()
    expected = _sample_me(user_id)
    expected.profile.name = "Ada"
    expected.profile.city = "Telangana"

    app.dependency_overrides[deps.get_current_user_id] = lambda: user_id

    def fake_patch(_db, uid: uuid.UUID, body):
        assert uid == user_id
        assert body.name == "Ada"
        return expected

    monkeypatch.setattr("app.services.me_service.patch_profile", fake_patch)

    try:
        response = client.patch(
            "/api/me/profile",
            headers={"Authorization": "Bearer test-token"},
            json={"name": "Ada", "city": "Telangana"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["profile"]["name"] == "Ada"
    assert body["profile"]["city"] == "Telangana"


def test_patch_me_profile_user_not_found(monkeypatch) -> None:
    user_id = uuid.uuid4()
    app.dependency_overrides[deps.get_current_user_id] = lambda: user_id
    monkeypatch.setattr(
        "app.services.me_service.patch_profile",
        lambda _db, _uid, _body: None,
    )

    try:
        response = client.patch(
            "/api/me/profile",
            headers={"Authorization": "Bearer test-token"},
            json={"name": "Ada"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401