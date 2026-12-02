import uuid
from datetime import date, datetime

from sqlmodel import Field

from app.models.base import BaseTable


class Goal(BaseTable, table=True):
    __tablename__ = "goals"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    dimension_id: uuid.UUID | None = Field(
        default=None, foreign_key="life_dimensions.id", ondelete="SET NULL", index=True
    )
    title: str = Field(max_length=200)
    description: str | None = None
    goal_type: str = Field(default="quantitative", max_length=20)
    status: str = Field(default="draft", max_length=20, index=True)
    priority: int = Field(default=3, ge=1, le=5)
    start_date: date | None = None
    target_date: date | None = None
    measurement_method: str | None = Field(default=None, max_length=200)
    baseline_value: float | None = None
    target_value: float | None = None
    current_value: float | None = None
    completion_evidence: str | None = None
    completed_at: datetime | None = None


class Milestone(BaseTable, table=True):
    __tablename__ = "milestones"

    goal_id: uuid.UUID = Field(
        foreign_key="goals.id", ondelete="CASCADE", index=True
    )
    title: str = Field(max_length=200)
    description: str | None = None
    status: str = Field(default="pending", max_length=20)
    due_date: date | None = None
    completed_at: datetime | None = None
    position: int = Field(default=0)
