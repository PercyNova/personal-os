import uuid
from datetime import date, datetime

from pydantic import Field
from sqlmodel import SQLModel

from app.models.enums import EntryType
from app.schemas.common import Schema


class JournalEntryCreate(SQLModel):
    entry_date: date
    entry_type: EntryType = EntryType.DAILY_REFLECTION
    title: str | None = Field(default=None, max_length=200)
    content: str = Field(min_length=1)
    mood: int | None = Field(default=None, ge=1, le=5)
    prompt_responses: dict | None = None
    ai_processing_allowed: bool = False
    dimension_ids: list[uuid.UUID] = []


class JournalEntryUpdate(SQLModel):
    entry_type: EntryType | None = None
    title: str | None = Field(default=None, max_length=200)
    content: str | None = Field(default=None, min_length=1)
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
