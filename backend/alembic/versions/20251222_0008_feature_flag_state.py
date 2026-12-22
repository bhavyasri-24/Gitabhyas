"""Replace feature_flag_buckets with a single global bitset.

Revision ID: 20251222_0008
Revises: 20251222_0007
Create Date: 2025-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20251222_0008"
down_revision: Union[str, Sequence[str], None] = "20251222_0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            CREATE TABLE IF NOT EXISTS feature_flag_state (
                id INTEGER NOT NULL,
                bitset BIGINT NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                PRIMARY KEY (id)
            )
            """
        )
    )
    op.execute(
        sa.text(
            """
            INSERT INTO feature_flag_state (id, bitset)
            VALUES (1, 0)
            ON CONFLICT (id) DO NOTHING
            """
        )
    )
    bind = op.get_bind()
    has_buckets = bind.execute(
        sa.text("SELECT to_regclass('public.feature_flag_buckets') IS NOT NULL")
    ).scalar()
    if has_buckets:
        bind.execute(
            sa.text(
                """
                UPDATE feature_flag_state SET bitset = bitset | 1, updated_at = NOW()
                WHERE id = 1
                  AND EXISTS (
                    SELECT 1 FROM feature_flag_buckets
                    WHERE id = 'trial' AND global_enabled = true AND (bitset & 1) = 1
                  )
                """
            )
        )
        bind.execute(sa.text("DROP TABLE IF EXISTS feature_flag_buckets"))


def downgrade() -> None:
    op.create_table(
        "feature_flag_buckets",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("global_enabled", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("bitset", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.drop_table("feature_flag_state")
