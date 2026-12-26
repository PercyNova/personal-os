"""savings plan on finance accounts"""

import sqlalchemy as sa
from alembic import op

revision: str = "20261225savings"
down_revision: str | None = "20261224budgets"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("finance_accounts", sa.Column("savings_plan", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("finance_accounts", "savings_plan")
