from unittest.mock import MagicMock

from app.core.feature_flags import FLAG_TRIAL, METADATA_BITSET_KEY, decode_named
from app.db.models.feature_flag import FeatureFlag
from app.db.models.user import User
from app.services import feature_flag_service


def test_global_trial_column(monkeypatch) -> None:
    db = MagicMock()
    row = FeatureFlag(name="trial", bit=0, global_enabled=True, description="")
    monkeypatch.setattr(feature_flag_service.feature_flag_repo, "get_by_name", lambda _db, _n: row)
    assert feature_flag_service.is_trial_self_service_enabled(db) is True


def test_user_trial_bit_without_global(monkeypatch) -> None:
    db = MagicMock()
    row = FeatureFlag(name="trial", bit=0, global_enabled=False, description="")
    monkeypatch.setattr(feature_flag_service.feature_flag_repo, "get_by_name", lambda _db, _n: row)
    user = User(phone="+91", metadata_={METADATA_BITSET_KEY: 1})
    assert feature_flag_service.is_flag_enabled(db, FLAG_TRIAL, user=user) is True
    assert feature_flag_service.is_flag_enabled(db, FLAG_TRIAL, user=None) is False


def test_set_user_flags_writes_metadata() -> None:
    user = User(phone="+91", metadata_={})
    bits = feature_flag_service.set_user_flags(user, {FLAG_TRIAL: True})
    assert bits == 1
    assert user.metadata_[METADATA_BITSET_KEY] == 1


def test_decode_named_includes_bit_and_name() -> None:
    rows = decode_named(1)
    assert rows[0]["name"] == "trial"
    assert rows[0]["bit"] == 0
    assert rows[0]["enabled"] is True
