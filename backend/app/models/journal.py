import uuid
from datetime import date

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class JournalEntry(BaseTable, table=True):
    __tablename__ = "journal_entries"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    entry_date: date = Field(index=True)
    entry_type: str = Field(default="daily_reflection", max_length=30)
    title: str | None = Field(default=None, max_length=200)
    content: str
    mood: int | None = Field(default=None, ge=1, le=5)
    prompt_responses: dict | None = Field(
        default=None, sa_column=Column(JSON, nullable=True)
    )
    ai_processing_allowed: bool = False


class JournalEntryDimension(BaseTable, table=True):
    __tablename__ = "journal_entry_dimensions"
    __table_args__ = (
        UniqueConstraint("entry_id", "dimension_id", name="uq_entry_dimension"),
    )

    entry_id: uuid.UUID = Field(
        foreign_key="journal_entries.id", ondelete="CASCADE", index=True
    )
    dimension_id: uuid.UUID = Field(
        foreign_key="life_dimensions.id", ondelete="CASCADE", index=True
    )
