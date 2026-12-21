import uuid
from datetime import datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class WorkoutSession(BaseTable, table=True):
    __tablename__ = "workout_sessions"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    title: str = Field(max_length=180)
    performed_at: datetime = Field(index=True)
    duration_minutes: int | None = Field(default=None, ge=1, le=600)
    notes: str | None = None


class WorkoutSet(BaseTable, table=True):
    __tablename__ = "workout_sets"
    __table_args__ = (
        UniqueConstraint("session_id", "exercise_slug", "set_number", name="uq_workout_set_session_exercise_set"),
    )

    session_id: uuid.UUID = Field(foreign_key="workout_sessions.id", ondelete="CASCADE", index=True)
    exercise_slug: str = Field(max_length=80, index=True)
    exercise_name: str = Field(max_length=180)
    set_number: int = Field(ge=1)
    reps: int = Field(ge=1, le=1000)
    weight_kg: float = Field(default=0, ge=0, le=2000)
    rpe: float | None = Field(default=None, ge=1, le=10)
