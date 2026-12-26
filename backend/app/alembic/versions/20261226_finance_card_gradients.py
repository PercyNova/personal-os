"""add finance card gradient presets

Revision ID: 20261226glass
Revises: 20261225savings
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261226glass"
down_revision: str | None = "20261225targets"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("finance_accounts", sa.Column("card_gradient", sa.String(length=40), nullable=False, server_default="mist"))


def downgrade() -> None:
    op.drop_column("finance_accounts", "card_gradient")
