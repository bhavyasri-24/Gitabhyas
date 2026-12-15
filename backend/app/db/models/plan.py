from __future__ import annotations

from sqlalchemy import Boolean, ForeignKey, Integer, SmallInteger, String, Text  # noqa: F401
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, SoftDeleteMixin, TimestampMixin


class Plan(Base, SoftDeleteMixin, TimestampMixin):
    __tablename__ = "plans"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    price_inr_month: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    max_chapter: Mapped[int] = mapped_column(Integer, nullable=False)
    confusion_teaser_pct: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default="0")
    gateway_product_id: Mapped[str | None] = mapped_column(Text)
    gateway_price_id: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    feature_links: Mapped[list["PlanFeature"]] = relationship(back_populates="plan")
    subscriptions: Mapped[list["Subscription"]] = relationship(back_populates="plan")
    payments: Mapped[list["Payment"]] = relationship(back_populates="plan")


class PlanFeature(Base, SoftDeleteMixin, TimestampMixin):
    __tablename__ = "plan_features"

    plan_id: Mapped[str] = mapped_column(String(32), ForeignKey("plans.id"), primary_key=True)
    feature_id: Mapped[str] = mapped_column(String(32), ForeignKey("features.id"), primary_key=True)

    plan: Mapped["Plan"] = relationship(back_populates="feature_links")
    feature: Mapped["Feature"] = relationship(back_populates="plan_links")