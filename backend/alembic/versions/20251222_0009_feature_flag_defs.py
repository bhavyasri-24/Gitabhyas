"""Catalog table: feature name ↔ bit in the global/user bitsets.

Revision ID: 20251222_0009
Revises: 20251222_0008
Create Date: 2025-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20251222_0009"
down_revision: Union[str, Sequence[str], None] = "20251222_0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "feature_flag_defs",
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("bit", sa.Integer(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("name", name=op.f("pk_feature_flag_defs")),
        sa.UniqueConstraint("bit", name="uq_feature_flag_defs_bit"),
    )
    op.execute(
        sa.text(
            """
            INSERT INTO feature_flag_defs (name, bit, description)
            VALUES (
                'trial',
                0,
                'Self-serve Start trial (app + POST /api/trial/start)'
            )
            ON CONFLICT (name) DO UPDATE SET
                bit = EXCLUDED.bit,
                description = EXCLUDED.description,
                updated_at = NOW()
            """
        )
    )


def downgrade() -> None:
    op.drop_table("feature_flag_defs")
