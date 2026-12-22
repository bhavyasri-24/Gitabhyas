from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.feature_flags import (
    FLAG_TRIAL,
    FLAGS_BY_NAME,
    METADATA_BITSET_KEY,
    apply_flag_map,
    bit_on,
    decode_named,
)
from app.db.models.user import User
from app.repositories import feature_flag_repo


def user_bitset(user: User | None) -> int:
    if user is None:
        return 0
    raw = (user.metadata_ or {}).get(METADATA_BITSET_KEY)
    if isinstance(raw, bool):
        return 0
    if isinstance(raw, int):
        return raw
    if isinstance(raw, str) and raw.isdigit():
        return int(raw)
    return 0


def is_flag_enabled(db: Session, name: str, *, user: User | None = None) -> bool:
    flag = FLAGS_BY_NAME.get(name)
    if flag is None:
        return False
    if bit_on(user_bitset(user), flag.bit):
        return True
    row = feature_flag_repo.get_by_name(db, name)
    if row is None:
        if name == FLAG_TRIAL:
            return get_settings().trial_self_service_enabled
        return False
    return bool(row.global_enabled)


def is_trial_self_service_enabled(db: Session, user: User | None = None) -> bool:
    return is_flag_enabled(db, FLAG_TRIAL, user=user)


def serialize_global(db: Session) -> dict[str, Any]:
    rows = feature_flag_repo.ensure_catalog(db)
    flags = [
        {
            "name": row.name,
            "bit": row.bit,
            "enabled": bool(row.global_enabled),
            "description": row.description,
        }
        for row in rows
    ]
    packed = 0
    for row in rows:
        if row.global_enabled:
            packed |= 1 << row.bit
    return {"bitset": packed, "flags": flags}


def set_global_flags(db: Session, flags: dict[str, bool]) -> dict[str, Any]:
    for name, enabled in flags.items():
        if name not in FLAGS_BY_NAME:
            raise ValueError("unknown_flag")
        feature_flag_repo.set_global_enabled(db, name, enabled)
    db.commit()
    return serialize_global(db)


def set_trial_self_service_enabled(db: Session, enabled: bool) -> bool:
    set_global_flags(db, {FLAG_TRIAL: enabled})
    return enabled


def set_user_flags(user: User, flags: dict[str, bool]) -> int:
    try:
        next_bits = apply_flag_map(user_bitset(user), flags)
    except KeyError as exc:
        raise ValueError("unknown_flag") from exc
    meta = dict(user.metadata_ or {})
    meta[METADATA_BITSET_KEY] = next_bits
    user.metadata_ = meta
    return next_bits
