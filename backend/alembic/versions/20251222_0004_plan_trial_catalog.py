"""Add inactive TRIAL plan row (catalog only; not sold or subscribed).

Revision ID: 20251222_0004
Revises: 20251222_0003
Create Date: 2025-12-22

Runtime trial still uses users.trial_* and entitlement_service; this row documents
features/max_chapter for reporting and future APIs. active=false hides it from checkout.
"""

from typing import Sequence, Union

from alembic import op
from sqlalchemy import text

revision: str = "20251222_0004"
down_revision: Union[str, Sequence[str], None] = "20251222_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        text(
            """
            INSERT INTO plans (
                id, name, price_inr_month, max_chapter, confusion_teaser_pct,
                active, sort_order, deleted, created_at
            )
            VALUES ('TRIAL', 'Trial', 0, 5, 0, false, 5, false, NOW())
            ON CONFLICT (id) DO NOTHING
            """
        )
    )
    for feature_id in ("UVACHA", "NUMBERING"):
        op.execute(
            text(
                f"""
                INSERT INTO plan_features (plan_id, feature_id, deleted, created_at)
                SELECT 'TRIAL', '{feature_id}', false, NOW()
                WHERE EXISTS (SELECT 1 FROM plans WHERE id = 'TRIAL')
                ON CONFLICT (plan_id, feature_id) DO NOTHING
                """
            )
        )


def downgrade() -> None:
    op.execute(text("DELETE FROM plan_features WHERE plan_id = 'TRIAL'"))
    op.execute(text("DELETE FROM plans WHERE id = 'TRIAL'"))