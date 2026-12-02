import uuid

from sqlmodel import Field

from app.models.base import BaseTable


class Resource(BaseTable, table=True):
    __tablename__ = "resources"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    title: str = Field(max_length=200)
    resource_type: str = Field(default="book", max_length=20)
    status: str = Field(default="planned", max_length=20)
    author: str | None = Field(default=None, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    dimension_id: uuid.UUID | None = Field(
        default=None, foreign_key="life_dimensions.id", ondelete="SET NULL"
    )
    summary: str | None = None


class ResourceNote(BaseTable, table=True):
    __tablename__ = "resource_notes"

    resource_id: uuid.UUID = Field(
        foreign_key="resources.id", ondelete="CASCADE", index=True
    )
    content: str
    page_reference: str | None = Field(default=None, max_length=60)
