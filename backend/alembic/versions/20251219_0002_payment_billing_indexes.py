"""Payment billing indexes for idempotency.

Revision ID: 20251219_0002
Revises: 20251216_0001
Create Date: 2025-12-19
"""

from typing import Sequence, Union

from alembic import op

revision: str = "20251219_0002"
down_revision: Union[str, Sequence[str], None] = "20251216_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_payments_gateway_order_id
        ON payments (gateway_order_id)
        WHERE deleted = false AND gateway_order_id IS NOT NULL
        """
    )
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_gateway_payment_id_active
        ON payments (gateway_payment_id)
        WHERE deleted = false AND gateway_payment_id IS NOT NULL
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_payments_gateway_payment_id_active")
    op.execute("DROP INDEX IF EXISTS ix_payments_gateway_order_id")