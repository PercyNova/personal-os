"""add savings targets and reconcile savings plan column"""

import sqlalchemy as sa
from alembic import op

revision: str = "20261225targets"
down_revision: str | None = "20261225savings"
branch_labels = None
depends_on = None


def upgrade() -> None:
    columns = {
        column["name"]
        for column in sa.inspect(op.get_bind()).get_columns("finance_accounts")
    }

    if "savings_goal" not in columns:
        op.add_column(
            "finance_accounts",
            sa.Column("savings_goal", sa.String(length=160), nullable=True),
        )

    if "target_amount" not in columns:
        op.add_column(
            "finance_accounts",
            sa.Column("target_amount", sa.Numeric(14, 2), nullable=True),
        )

    if "target_date" not in columns:
        op.add_column(
            "finance_accounts",
            sa.Column("target_date", sa.Date(), nullable=True),
        )

    if "savings_plan" not in columns:
        op.add_column(
            "finance_accounts",
            sa.Column("savings_plan", sa.JSON(), nullable=True),
        )


def downgrade() -> None:
    columns = {
        column["name"]
        for column in sa.inspect(op.get_bind()).get_columns("finance_accounts")
    }

    for column in ("target_date", "target_amount", "savings_goal"):
        if column in columns:
            op.drop_column("finance_accounts", column)