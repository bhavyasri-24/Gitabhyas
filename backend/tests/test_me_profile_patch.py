import uuid
from unittest.mock import MagicMock

from app.db.models.user import User
from app.schemas.me import MeProfilePatchRequest
from app.services import me_service


def test_patch_profile_merges_metadata(monkeypatch) -> None:
    user_id = uuid.uuid4()
    user = User(
        id=user_id,
        phone="+919876543210",
        display_locale="te",
        metadata_={"name": "Old", "state": "Karnataka"},
    )
    db = MagicMock()
    merged: list[dict] = []

    monkeypatch.setattr(me_service.user_repo, "get_by_id", lambda _db, uid: user if uid == user_id else None)
    monkeypatch.setattr(
        me_service.user_repo,
        "merge_profile_metadata",
        lambda _db, _user, profile: merged.append(dict(profile)),
    )
    monkeypatch.setattr(
        me_service,
        "build_me_response",
        lambda _db, _user, now=None: MagicMock(),
    )

    me_service.patch_profile(
        db,
        user_id,
        MeProfilePatchRequest(name="Ada", city="Telangana", language="te"),
    )

    assert db.commit.called
    assert merged
    assert merged[0]["name"] == "Ada"
    assert merged[0]["city"] == "Telangana"
    assert merged[0]["state"] == "Telangana"
    assert user.display_locale == "te"


def test_patch_profile_partial_fields(monkeypatch) -> None:
    user_id = uuid.uuid4()
    user = User(id=user_id, phone="+919876543210", display_locale="te", metadata_={})
    db = MagicMock()
    merged: list[dict] = []

    monkeypatch.setattr(me_service.user_repo, "get_by_id", lambda _db, uid: user)
    monkeypatch.setattr(
        me_service.user_repo,
        "merge_profile_metadata",
        lambda _db, _user, profile: merged.append(dict(profile)),
    )
    monkeypatch.setattr(me_service, "build_me_response", lambda _db, _user, now=None: MagicMock())

    me_service.patch_profile(db, user_id, MeProfilePatchRequest(dob="1990-05-01"))

    assert merged == [{"dob": "1990-05-01"}]