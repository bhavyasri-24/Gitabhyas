"""Single feature_flags table (name, bit, global_enabled, description).

Revision ID: 20251222_0010
Revises: 20251222_0009
Create Date: 2025-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20251222_0010"
down_revision: Union[str, Sequence[str], None] = "20251222_0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "feature_flags",
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("bit", sa.Integer(), nullable=False),
        sa.Column("global_enabled", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("name", name=op.f("pk_feature_flags")),
        sa.UniqueConstraint("bit", name="uq_feature_flags_bit"),
    )
    bind = op.get_bind()
    has_defs = bind.execute(sa.text("SELECT to_regclass('public.feature_flag_defs') IS NOT NULL")).scalar()
    has_state = bind.execute(sa.text("SELECT to_regclass('public.feature_flag_state') IS NOT NULL")).scalar()
    if has_defs:
        bind.execute(
            sa.text(
                """
                INSERT INTO feature_flags (name, bit, global_enabled, description, created_at, updated_at)
                SELECT
                    d.name,
                    d.bit,
                    COALESCE(
                        (
                            SELECT (s.bitset & (1::bigint << d.bit)) <> 0
                            FROM feature_flag_state s
                            WHERE s.id = 1
                        ),
                        false
                    ),
                    d.description,
                    d.created_at,
                    NOW()
                FROM feature_flag_defs d
                ON CONFLICT (name) DO NOTHING
                """
            )
            if has_state
            else sa.text(
                """
                INSERT INTO feature_flags (name, bit, global_enabled, description, created_at, updated_at)
                SELECT d.name, d.bit, false, d.description, d.created_at, NOW()
                FROM feature_flag_defs d
                ON CONFLICT (name) DO NOTHING
                """
            )
        )
    bind.execute(
        sa.text(
            """
            INSERT INTO feature_flags (name, bit, global_enabled, description)
            VALUES (
                'trial',
                0,
                false,
                'Self-serve Start trial (app + POST /api/trial/start)'
            )
            ON CONFLICT (name) DO NOTHING
            """
        )
    )
    op.execute(sa.text("DROP TABLE IF EXISTS feature_flag_defs"))
    op.execute(sa.text("DROP TABLE IF EXISTS feature_flag_state"))


def downgrade() -> None:
    op.create_table(
        "feature_flag_state",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bitset", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "feature_flag_defs",
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("bit", sa.Integer(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("name"),
    )
    op.drop_table("feature_flags")
