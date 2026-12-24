"""add monthly category budgets

Revision ID: 20261224budgets
Revises: 20261224recurring
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261224budgets"
down_revision: str | None = "20261224recurring"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "finance_budgets",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("category", sa.String(length=60), nullable=False),
        sa.Column("month_start", sa.Date(), nullable=False),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("rollover_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "category", "month_start", name="uq_finance_budget_user_category_month"),
    )
    op.create_index("ix_finance_budgets_user_id", "finance_budgets", ["user_id"])
    op.create_index("ix_finance_budgets_category", "finance_budgets", ["category"])
    op.create_index("ix_finance_budgets_month_start", "finance_budgets", ["month_start"])


def downgrade() -> None:
    op.drop_index("ix_finance_budgets_month_start", table_name="finance_budgets")
    op.drop_index("ix_finance_budgets_category", table_name="finance_budgets")
    op.drop_index("ix_finance_budgets_user_id", table_name="finance_budgets")
    op.drop_table("finance_budgets")
