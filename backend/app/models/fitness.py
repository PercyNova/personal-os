import uuid
from datetime import datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class WorkoutSession(BaseTable, table=True):
    __tablename__ = "workout_sessions"
    __table_args__ = (
        UniqueConstraint(
            "user_id", "source", "external_id",
            name="uq_workout_session_user_source_external",
        ),
    )

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    title: str = Field(max_length=180)
    performed_at: datetime = Field(index=True)
    duration_minutes: int | None = Field(default=None, ge=1, le=600)
    notes: str | None = None
    source: str = Field(default="manual", max_length=20, index=True)
    external_id: str | None = Field(default=None, max_length=255, index=True)


class WorkoutSet(BaseTable, table=True):
    __tablename__ = "workout_sets"
    __table_args__ = (
        UniqueConstraint("session_id", "exercise_slug", "set_number", name="uq_workout_set_session_exercise_set"),
    )

    session_id: uuid.UUID = Field(foreign_key="workout_sessions.id", ondelete="CASCADE", index=True)
    exercise_slug: str = Field(max_length=80, index=True)
    exercise_name: str = Field(max_length=180)
    set_number: int = Field(ge=1)
    reps: int | None = Field(default=None, ge=1, le=1000)
    weight_kg: float = Field(default=0, ge=0, le=2000)
    rpe: float | None = Field(default=None, ge=1, le=10)
    distance_km: float | None = Field(default=None, ge=0)
    duration_seconds: int | None = Field(default=None, ge=0)
    set_type: str = Field(default="normal", max_length=30)
    superset_id: str | None = Field(default=None, max_length=80)
    exercise_notes: str | None = None
