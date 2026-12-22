"""Rename paid plans to Plus / Pro / Premium and remap features.

Revision ID: 20251222_0003
Revises: 20251219_0002
Create Date: 2025-12-22

Plus (₹20): ALL_CHAPTERS
Pro (₹50): ALL_CHAPTERS, UVACHA, CONFUSION
Premium (₹80): ALL_CHAPTERS, UVACHA, CONFUSION, NUMBERING
"""

from typing import Sequence, Union

from alembic import op
from sqlalchemy import text

revision: str = "20251222_0003"
down_revision: Union[str, Sequence[str], None] = "20251219_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _rename_plan_id(old_id: str, new_id: str, new_name: str) -> None:
    """Create target plan row, repoint FKs, then remove old plan id (no ON UPDATE CASCADE)."""
    op.execute(
        f"""
        INSERT INTO plans (
            id, name, price_inr_month, max_chapter, confusion_teaser_pct,
            gateway_product_id, gateway_price_id, active, sort_order, deleted, created_at
        )
        SELECT
            '{new_id}', '{new_name}', price_inr_month, max_chapter, confusion_teaser_pct,
            gateway_product_id, gateway_price_id, active, sort_order, deleted, NOW()
        FROM plans
        WHERE id = '{old_id}'
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
        """
    )
    op.execute(
        f"""
        UPDATE subscriptions SET plan_id = '{new_id}' WHERE plan_id = '{old_id}'
        """
    )
    op.execute(
        f"""
        UPDATE payments SET plan_id = '{new_id}' WHERE plan_id = '{old_id}'
        """
    )
    op.execute(
        f"""
        UPDATE plan_features SET plan_id = '{new_id}' WHERE plan_id = '{old_id}'
        """
    )
    op.execute(f"DELETE FROM plans WHERE id = '{old_id}'")


def upgrade() -> None:
    bind = op.get_bind()
    has_chapters = bind.execute(text("SELECT 1 FROM plans WHERE id = 'CHAPTERS' LIMIT 1")).first()
    if has_chapters:
        _rename_plan_id("CHAPTERS", "PLUS", "Plus")

    has_confusion = bind.execute(text("SELECT 1 FROM plans WHERE id = 'CONFUSION' LIMIT 1")).first()
    if has_confusion:
        _rename_plan_id("CONFUSION", "PREMIUM", "Premium")

    op.execute("UPDATE plans SET name = 'Pro', confusion_teaser_pct = 0 WHERE id = 'PRO'")
    op.execute("UPDATE plans SET confusion_teaser_pct = 0 WHERE id = 'PREMIUM'")

    op.execute(
        """
        DELETE FROM plan_features
        WHERE plan_id = 'PRO' AND feature_id = 'NUMBERING'
        """
    )
    op.execute(
        """
        INSERT INTO plan_features (plan_id, feature_id, deleted, created_at)
        SELECT 'PRO', 'CONFUSION', false, NOW()
        WHERE EXISTS (SELECT 1 FROM plans WHERE id = 'PRO')
        ON CONFLICT (plan_id, feature_id) DO NOTHING
        """
    )

    op.execute(
        """
        INSERT INTO plan_features (plan_id, feature_id, deleted, created_at)
        SELECT 'PLUS', 'ALL_CHAPTERS', false, NOW()
        WHERE EXISTS (SELECT 1 FROM plans WHERE id = 'PLUS')
        ON CONFLICT (plan_id, feature_id) DO NOTHING
        """
    )
    for plan_id, feature_id in (
        ("PRO", "ALL_CHAPTERS"),
        ("PRO", "UVACHA"),
        ("PREMIUM", "ALL_CHAPTERS"),
        ("PREMIUM", "UVACHA"),
        ("PREMIUM", "NUMBERING"),
        ("PREMIUM", "CONFUSION"),
    ):
        op.execute(
            f"""
            INSERT INTO plan_features (plan_id, feature_id, deleted, created_at)
            SELECT '{plan_id}', '{feature_id}', false, NOW()
            WHERE EXISTS (SELECT 1 FROM plans WHERE id = '{plan_id}')
            ON CONFLICT (plan_id, feature_id) DO NOTHING
            """
        )


def downgrade() -> None:
    op.execute(
        """
        DELETE FROM plan_features
        WHERE plan_id = 'PRO' AND feature_id = 'CONFUSION'
        """
    )
    op.execute(
        """
        INSERT INTO plan_features (plan_id, feature_id, deleted, created_at)
        SELECT 'PRO', 'NUMBERING', false, NOW()
        WHERE EXISTS (SELECT 1 FROM plans WHERE id = 'PRO')
        ON CONFLICT (plan_id, feature_id) DO NOTHING
        """
    )
    op.execute("UPDATE plans SET name = 'Pro', confusion_teaser_pct = 15 WHERE id = 'PRO'")

    bind = op.get_bind()
    if bind.execute(text("SELECT 1 FROM plans WHERE id = 'PREMIUM' LIMIT 1")).first():
        _rename_plan_id("PREMIUM", "CONFUSION", "Confusion")
    if bind.execute(text("SELECT 1 FROM plans WHERE id = 'PLUS' LIMIT 1")).first():
        _rename_plan_id("PLUS", "CHAPTERS", "Chapters")