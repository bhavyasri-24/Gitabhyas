from __future__ import annotations

from sqlalchemy import Boolean, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampUpdateMixin


class FeatureFlag(Base, TimestampUpdateMixin):
    """One row per product flag: name, bit, global on/off, description."""

    __tablename__ = "feature_flags"
    __table_args__ = (UniqueConstraint("bit", name="uq_feature_flags_bit"),)

    name: Mapped[str] = mapped_column(String(64), primary_key=True)
    bit: Mapped[int] = mapped_column(Integer, nullable=False)
    global_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    description: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
