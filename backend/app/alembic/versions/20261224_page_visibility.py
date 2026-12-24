"""add per-user page visibility preferences

Revision ID: 20261224pages
Revises: 20261223hevy
Create Date: 2026-12-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261224pages"
down_revision: str | None = "20261223hevy"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "user_settings",
        sa.Column(
            "hidden_pages",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("""'["food"]'"""),
        ),
    )


def downgrade() -> None:
    op.drop_column("user_settings", "hidden_pages")
