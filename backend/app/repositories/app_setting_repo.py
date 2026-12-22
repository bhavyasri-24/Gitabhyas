from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models.app_setting import AppSetting


def get_value(db: Session, key: str) -> str | None:
    row = db.scalars(select(AppSetting).where(AppSetting.key == key)).first()
    return row.value if row is not None else None


def upsert_value(db: Session, key: str, value: str) -> AppSetting:
    row = db.scalars(select(AppSetting).where(AppSetting.key == key)).first()
    if row is None:
        row = AppSetting(key=key, value=value)
        db.add(row)
    else:
        row.value = value
    db.flush()
    return row
