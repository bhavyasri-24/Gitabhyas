from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.feature_flags import FLAGS
from app.db.models.feature_flag import FeatureFlag


def get_by_name(db: Session, name: str) -> FeatureFlag | None:
    return db.scalars(select(FeatureFlag).where(FeatureFlag.name == name)).first()


def list_flags(db: Session) -> list[FeatureFlag]:
    return list(db.scalars(select(FeatureFlag).order_by(FeatureFlag.bit, FeatureFlag.name)).all())


def ensure_catalog(db: Session) -> list[FeatureFlag]:
    """Insert missing flags from code; update bit/description; leave global_enabled as-is."""
    existing = {row.name: row for row in list_flags(db)}
    for flag in FLAGS:
        row = existing.get(flag.name)
        if row is None:
            db.add(
                FeatureFlag(
                    name=flag.name,
                    bit=flag.bit,
                    global_enabled=False,
                    description=flag.description,
                )
            )
        else:
            row.bit = flag.bit
            row.description = flag.description
    db.flush()
    return list_flags(db)


def set_global_enabled(db: Session, name: str, enabled: bool) -> FeatureFlag:
    ensure_catalog(db)
    row = get_by_name(db, name)
    if row is None:
        raise KeyError(name)
    row.global_enabled = enabled
    db.flush()
    return row
