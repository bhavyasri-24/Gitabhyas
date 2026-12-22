from __future__ import annotations

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampUpdateMixin

KEY_TRIAL_SELF_SERVICE = "trial_self_service_enabled"


class AppSetting(Base, TimestampUpdateMixin):
    """Runtime product flags (support API). Overrides env when a row exists."""

    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)
