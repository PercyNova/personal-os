"""health overview metrics and profile

Revision ID: 20261223health
Revises: 20261221fit
Create Date: 2026-12-23
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261223health"
down_revision: str | None = "20261221fit"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "health_profiles",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("height_cm", sa.Float(), nullable=True),
        sa.Column("goal_weight_kg", sa.Float(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id"),
    )
    op.create_index("ix_health_profiles_user_id", "health_profiles", ["user_id"])
    op.create_table(
        "health_metrics",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("metric_type", sa.String(length=40), nullable=False),
        sa.Column("value", sa.Float(), nullable=False),
        sa.Column("unit", sa.String(length=20), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("notes", sa.String(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_health_metrics_user_id", "health_metrics", ["user_id"])
    op.create_index("ix_health_metrics_metric_type", "health_metrics", ["metric_type"])
    op.create_index("ix_health_metrics_recorded_at", "health_metrics", ["recorded_at"])


def downgrade() -> None:
    op.drop_index("ix_health_metrics_recorded_at", table_name="health_metrics")
    op.drop_index("ix_health_metrics_metric_type", table_name="health_metrics")
    op.drop_index("ix_health_metrics_user_id", table_name="health_metrics")
    op.drop_table("health_metrics")
    op.drop_index("ix_health_profiles_user_id", table_name="health_profiles")
    op.drop_table("health_profiles")
