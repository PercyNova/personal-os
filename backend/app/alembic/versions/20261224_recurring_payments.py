"""add recurring payment schedules
Revision ID: 20261224recurring
Revises: 20261224finance
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261224recurring"
down_revision: str | None = "20261224finance"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "recurring_payments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("account_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("merchant", sa.String(160), nullable=True),
        sa.Column("description", sa.String(240), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("next_due_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("term_months", sa.Integer(), nullable=True),
        sa.Column("occurrences_created", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["account_id"], ["finance_accounts.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_recurring_payments_user_id", "recurring_payments", ["user_id"])
    op.create_index("ix_recurring_payments_account_id", "recurring_payments", ["account_id"])
    op.create_index("ix_recurring_payments_category", "recurring_payments", ["category"])
    op.create_index("ix_recurring_payments_next_due_date", "recurring_payments", ["next_due_date"])
    op.create_index("ix_recurring_payments_status", "recurring_payments", ["status"])
    op.add_column("finance_transactions", sa.Column("recurring_payment_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_finance_transactions_recurring_payment_id",
        "finance_transactions",
        "recurring_payments",
        ["recurring_payment_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_finance_transactions_recurring_payment_id",
        "finance_transactions",
        ["recurring_payment_id"],
    )
    op.create_index(
        "uq_finance_transactions_recurring_occurrence",
        "finance_transactions",
        ["recurring_payment_id", "occurred_at"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_finance_transactions_recurring_occurrence", table_name="finance_transactions")
    op.drop_index("ix_finance_transactions_recurring_payment_id", table_name="finance_transactions")
    op.drop_constraint("fk_finance_transactions_recurring_payment_id", "finance_transactions", type_="foreignkey")
    op.drop_column("finance_transactions", "recurring_payment_id")
    op.drop_table("recurring_payments")
