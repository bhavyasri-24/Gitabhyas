"""feature_flag_buckets (global switch + bitset) replacing app_settings.

Revision ID: 20251222_0007
Revises: 20251222_0006
Create Date: 2025-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20251222_0007"
down_revision: Union[str, Sequence[str], None] = "20251222_0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            CREATE TABLE IF NOT EXISTS feature_flag_buckets (
                id VARCHAR(32) NOT NULL,
                name TEXT NOT NULL,
                global_enabled BOOLEAN NOT NULL DEFAULT false,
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
            INSERT INTO feature_flag_buckets (id, name, global_enabled, bitset)
            VALUES ('trial', 'Trial', false, 0)
            ON CONFLICT (id) DO NOTHING
            """
        )
    )
    bind = op.get_bind()
    has_settings = bind.execute(
        sa.text("SELECT to_regclass('public.app_settings') IS NOT NULL")
    ).scalar()
    if has_settings:
        bind.execute(
            sa.text(
                """
                UPDATE feature_flag_buckets SET
                    global_enabled = true,
                    bitset = bitset | 1,
                    updated_at = NOW()
                WHERE id = 'trial'
                  AND EXISTS (
                    SELECT 1 FROM app_settings
                    WHERE key = 'trial_self_service_enabled'
                      AND lower(value) IN ('true', '1', 'yes', 'on')
                  )
                """
            )
        )
        bind.execute(sa.text("DROP TABLE IF EXISTS app_settings"))


def downgrade() -> None:
    op.create_table(
        "app_settings",
        sa.Column("key", sa.String(length=64), nullable=False),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )
    op.drop_table("feature_flag_buckets")
