import uuid
from datetime import date, datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class LifeProject(BaseTable, table=True):
    __tablename__ = "life_projects"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    title: str = Field(max_length=200)
    description: str | None = None
    status: str = Field(default="planned", max_length=20, index=True)
    start_date: date | None = None
    target_date: date | None = None
    resources: str | None = None
    completed_at: datetime | None = None


class ProjectTask(BaseTable, table=True):
    __tablename__ = "project_tasks"

    project_id: uuid.UUID = Field(
        foreign_key="life_projects.id", ondelete="CASCADE", index=True
    )
    title: str = Field(max_length=200)
    description: str | None = None
    status: str = Field(default="todo", max_length=20)
    due_date: date | None = None
    completed_at: datetime | None = None
    position: int = Field(default=0)


class ProjectGoalLink(BaseTable, table=True):
    __tablename__ = "project_goal_links"
    __table_args__ = (
        UniqueConstraint("project_id", "goal_id", name="uq_project_goal"),
    )

    project_id: uuid.UUID = Field(
        foreign_key="life_projects.id", ondelete="CASCADE", index=True
    )
    goal_id: uuid.UUID = Field(foreign_key="goals.id", ondelete="CASCADE", index=True)
