"""add savings goals to savings accounts
Revision ID: 20261225savings
Revises: 20261224budgets
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261225savings"
down_revision: str | None = "20261224budgets"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("finance_accounts", sa.Column("savings_goal", sa.String(length=160), nullable=True))
    op.add_column("finance_accounts", sa.Column("target_amount", sa.Numeric(14, 2), nullable=True))
    op.add_column("finance_accounts", sa.Column("target_date", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("finance_accounts", "target_date")
    op.drop_column("finance_accounts", "target_amount")
    op.drop_column("finance_accounts", "savings_goal")
