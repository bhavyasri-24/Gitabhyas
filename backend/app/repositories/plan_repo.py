from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import not_deleted_clause
from app.db.models.feature import Feature
from app.db.models.plan import Plan, PlanFeature

ACTIVE_PLAN = True


def get_plan_by_id(db: Session, plan_id: str) -> Plan | None:
    stmt = select(Plan).where(
        Plan.id == plan_id,
        Plan.active.is_(ACTIVE_PLAN),
        not_deleted_clause(Plan),
    )
    return db.scalars(stmt).first()


def list_feature_ids_for_plan(db: Session, plan_id: str) -> list[str]:
    stmt = (
        select(Feature.id)
        .join(
            PlanFeature,
            (PlanFeature.feature_id == Feature.id) & not_deleted_clause(PlanFeature),
        )
        .where(
            PlanFeature.plan_id == plan_id,
            Feature.active.is_(True),
            not_deleted_clause(Feature),
        )
        .order_by(Feature.sort_order, Feature.id)
    )
    return list(db.scalars(stmt).all())