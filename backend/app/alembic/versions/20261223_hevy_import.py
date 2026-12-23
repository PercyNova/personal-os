"""preserve Hevy workout import data

Revision ID: 20261223hevy
Revises: 20261223health
Create Date: 2026-12-23
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261223hevy"
down_revision: str | None = "20261223health"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("workout_sessions", sa.Column("source", sa.String(length=20), nullable=False, server_default="manual"))
    op.add_column("workout_sessions", sa.Column("external_id", sa.String(length=255), nullable=True))
    op.create_index("ix_workout_sessions_external_id", "workout_sessions", ["external_id"])
    op.create_unique_constraint("uq_workout_session_user_source_external", "workout_sessions", ["user_id", "source", "external_id"])

    op.alter_column("workout_sets", "reps", existing_type=sa.Integer(), nullable=True)
    op.add_column("workout_sets", sa.Column("distance_km", sa.Float(), nullable=True))
    op.add_column("workout_sets", sa.Column("duration_seconds", sa.Integer(), nullable=True))
    op.add_column("workout_sets", sa.Column("set_type", sa.String(length=30), nullable=False, server_default="normal"))
    op.add_column("workout_sets", sa.Column("superset_id", sa.String(length=80), nullable=True))
    op.add_column("workout_sets", sa.Column("exercise_notes", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("workout_sets", "exercise_notes")
    op.drop_column("workout_sets", "superset_id")
    op.drop_column("workout_sets", "set_type")
    op.drop_column("workout_sets", "duration_seconds")
    op.drop_column("workout_sets", "distance_km")
    op.alter_column("workout_sets", "reps", existing_type=sa.Integer(), nullable=False)
    op.drop_constraint("uq_workout_session_user_source_external", "workout_sessions", type_="unique")
    op.drop_index("ix_workout_sessions_external_id", table_name="workout_sessions")
    op.drop_column("workout_sessions", "external_id")
    op.drop_column("workout_sessions", "source")
