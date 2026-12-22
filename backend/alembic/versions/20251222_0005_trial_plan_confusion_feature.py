"""Add CONFUSION to catalog TRIAL plan_features.

Revision ID: 20251222_0005
Revises: 20251222_0004
Create Date: 2025-12-22
"""

from typing import Sequence, Union

from alembic import op
from sqlalchemy import text

revision: str = "20251222_0005"
down_revision: Union[str, Sequence[str], None] = "20251222_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        text(
            """
            INSERT INTO plan_features (plan_id, feature_id, deleted, created_at)
            SELECT 'TRIAL', 'CONFUSION', false, NOW()
            WHERE EXISTS (SELECT 1 FROM plans WHERE id = 'TRIAL')
            ON CONFLICT (plan_id, feature_id) DO NOTHING
            """
        )
    )


def downgrade() -> None:
    op.execute(
        text("DELETE FROM plan_features WHERE plan_id = 'TRIAL' AND feature_id = 'CONFUSION'")
    )