import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.models.enums import EntryType
from app.schemas.common import Schema


class JournalEntryCreate(SQLModel):
    entry_date: date
    entry_type: EntryType = EntryType.DAILY_REFLECTION
    title: str | None = Field(default=None, max_length=200)
    content: str = ""
    mood: int | None = Field(default=None, ge=1, le=5)
    prompt_responses: dict | None = None
    ai_processing_allowed: bool = False
    dimension_ids: list[uuid.UUID] = []

    @model_validator(mode="after")
    def check_required_text(self):
        # Achievements need a title and the story is optional; other entries need text.
        if self.entry_type == EntryType.ACHIEVEMENT:
            if not (self.title or "").strip():
                raise ValueError("An achievement needs a title")
        elif not self.content:
            raise ValueError("Content is required")
        return self


class MonthlyReflection(SQLModel):
    responses: dict[
        Literal["proud", "surprised", "difficult", "grateful", "remember"],
        Annotated[str, Field(max_length=4000)],
    ]


class JournalEntryUpdate(SQLModel):
    entry_date: date | None = None
    entry_type: EntryType | None = None
    title: str | None = Field(default=None, max_length=200)
    content: str | None = None
    mood: int | None = Field(default=None, ge=1, le=5)
    prompt_responses: dict | None = None
    ai_processing_allowed: bool | None = None
    dimension_ids: list[uuid.UUID] | None = None


class JournalEntryPublic(Schema):
    id: uuid.UUID
    entry_date: date
    entry_type: str
    title: str | None
    content: str
    mood: int | None
    prompt_responses: dict | None
    ai_processing_allowed: bool
    dimension_ids: list[uuid.UUID] = []
    created_at: datetime
    updated_at: datetime
