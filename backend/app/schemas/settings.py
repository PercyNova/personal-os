from pydantic import Field
from sqlmodel import SQLModel

from app.models.enums import AIMode
from app.schemas.common import Schema


class SettingsUpdate(SQLModel):
    ai_mode: AIMode | None = None
    ai_model: str | None = Field(default=None, max_length=120)
    allow_journal_ai: bool | None = None
    allow_ai_analysis: bool | None = None
    notification_preferences: dict | None = None
    hidden_pages: list[str] | None = None
    theme: str | None = Field(default=None, pattern="^(dark|light|system)$")
    week_starts_on: int | None = Field(default=None, ge=0, le=6)


class SettingsPublic(Schema):
    ai_mode: str
    ai_model: str | None
    allow_journal_ai: bool
    allow_ai_analysis: bool
    notification_preferences: dict
    hidden_pages: list[str]
    theme: str
    week_starts_on: int
