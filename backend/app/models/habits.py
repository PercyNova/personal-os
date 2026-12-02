import uuid
from datetime import date, datetime

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class Habit(BaseTable, table=True):
    __tablename__ = "habits"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    dimension_id: uuid.UUID | None = Field(
        default=None, foreign_key="life_dimensions.id", ondelete="SET NULL", index=True
    )
    title: str = Field(max_length=200)
    description: str | None = None
    schedule_type: str = Field(default="daily", max_length=20)
    target_frequency: int = Field(default=1, ge=1)
    period: str = Field(default="day", max_length=10)
    days_of_week: list[int] | None = Field(
        default=None, sa_column=Column(JSON, nullable=True)
    )
    start_date: date | None = None
    end_date: date | None = None
    is_active: bool = True
    reminder_time: str | None = Field(default=None, max_length=5)


class HabitLog(BaseTable, table=True):
    __tablename__ = "habit_logs"
    __table_args__ = (
        UniqueConstraint("habit_id", "log_date", name="uq_habit_log_date"),
    )

    habit_id: uuid.UUID = Field(
        foreign_key="habits.id", ondelete="CASCADE", index=True
    )
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    log_date: date = Field(index=True)
    status: str = Field(default="completed", max_length=20)
    value: float | None = None
    note: str | None = None
    skip_reason: str | None = None
    logged_at: datetime | None = None


class HabitGoalLink(BaseTable, table=True):
    __tablename__ = "habit_goal_links"
    __table_args__ = (
        UniqueConstraint("habit_id", "goal_id", name="uq_habit_goal"),
    )

    habit_id: uuid.UUID = Field(
        foreign_key="habits.id", ondelete="CASCADE", index=True
    )
    goal_id: uuid.UUID = Field(foreign_key="goals.id", ondelete="CASCADE", index=True)
