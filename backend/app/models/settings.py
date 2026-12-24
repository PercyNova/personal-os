import uuid

from sqlalchemy import JSON, Column
from sqlmodel import Field

from app.models.base import BaseTable


class UserSettings(BaseTable, table=True):
    __tablename__ = "user_settings"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", unique=True)
    ai_mode: str = Field(default="disabled", max_length=20)
    ai_model: str | None = Field(default=None, max_length=120)
    allow_journal_ai: bool = False
    allow_ai_analysis: bool = True
    notification_preferences: dict = Field(
        default_factory=dict, sa_column=Column(JSON, nullable=False)
    )
    hidden_pages: list[str] = Field(
        default_factory=lambda: ["food"],
        sa_column=Column(JSON, nullable=False),
    )
    theme: str = Field(default="dark", max_length=20)
    week_starts_on: int = Field(default=1, ge=0, le=6)
