import uuid
from datetime import date, datetime

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.models.enums import ProjectStatus, TaskStatus
from app.schemas.common import Schema


class ProjectCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    status: ProjectStatus = ProjectStatus.PLANNED
    start_date: date | None = None
    target_date: date | None = None
    resources: str | None = None
    goal_ids: list[uuid.UUID] = []

    @model_validator(mode="after")
    def _dates_in_order(self):
        if self.start_date and self.target_date and self.start_date > self.target_date:
            raise ValueError("start_date must be on or before target_date")
        return self


class ProjectUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: ProjectStatus | None = None
    start_date: date | None = None
    target_date: date | None = None
    resources: str | None = None


class TaskCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    due_date: date | None = None
    position: int = 0


class TaskUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: TaskStatus | None = None
    due_date: date | None = None
    position: int | None = None


class TaskPublic(Schema):
    id: uuid.UUID
    project_id: uuid.UUID
    title: str
    description: str | None
    status: str
    due_date: date | None
    completed_at: datetime | None
    position: int


class ProjectPublic(Schema):
    id: uuid.UUID
    title: str
    description: str | None
    status: str
    start_date: date | None
    target_date: date | None
    resources: str | None
    completed_at: datetime | None
    created_at: datetime
    goal_ids: list[uuid.UUID] = []
    task_count: int = 0
    tasks_done: int = 0


class ProjectDetail(ProjectPublic):
    tasks: list[TaskPublic] = []
