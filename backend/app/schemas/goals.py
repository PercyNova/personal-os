import uuid
from datetime import date, datetime

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.models.enums import GoalStatus, GoalType, MilestoneStatus
from app.schemas.common import Schema


class GoalCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    dimension_id: uuid.UUID | None = None
    goal_type: GoalType = GoalType.QUANTITATIVE
    status: GoalStatus = GoalStatus.DRAFT
    priority: int = Field(default=3, ge=1, le=5)
    start_date: date | None = None
    target_date: date | None = None
    measurement_method: str | None = Field(default=None, max_length=200)
    baseline_value: float | None = None
    target_value: float | None = None

    @model_validator(mode="after")
    def _dates_in_order(self):
        if self.start_date and self.target_date and self.start_date > self.target_date:
            raise ValueError("start_date must be on or before target_date")
        return self


class GoalUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    dimension_id: uuid.UUID | None = None
    goal_type: GoalType | None = None
    status: GoalStatus | None = None
    priority: int | None = Field(default=None, ge=1, le=5)
    start_date: date | None = None
    target_date: date | None = None
    measurement_method: str | None = Field(default=None, max_length=200)
    baseline_value: float | None = None
    target_value: float | None = None
    current_value: float | None = None
    completion_evidence: str | None = None


class MilestoneCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    due_date: date | None = None
    position: int = 0


class MilestoneUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: MilestoneStatus | None = None
    due_date: date | None = None
    position: int | None = None


class MilestonePublic(Schema):
    id: uuid.UUID
    goal_id: uuid.UUID
    title: str
    description: str | None
    status: str
    due_date: date | None
    completed_at: datetime | None
    position: int


class GoalPublic(Schema):
    id: uuid.UUID
    title: str
    description: str | None
    dimension_id: uuid.UUID | None
    goal_type: str
    status: str
    priority: int
    start_date: date | None
    target_date: date | None
    measurement_method: str | None
    baseline_value: float | None
    target_value: float | None
    current_value: float | None
    completion_evidence: str | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class GoalDetail(GoalPublic):
    milestones: list[MilestonePublic] = []


class GoalComplete(SQLModel):
    evidence: str = Field(min_length=3, max_length=2000)
