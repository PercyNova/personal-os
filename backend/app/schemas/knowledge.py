import uuid
from datetime import datetime

from pydantic import Field
from sqlmodel import SQLModel

from app.models.enums import ResourceStatus, ResourceType
from app.schemas.common import Schema


class ResourceCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    resource_type: ResourceType = ResourceType.BOOK
    status: ResourceStatus = ResourceStatus.PLANNED
    author: str | None = Field(default=None, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    dimension_id: uuid.UUID | None = None
    summary: str | None = None


class ResourceUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    resource_type: ResourceType | None = None
    status: ResourceStatus | None = None
    author: str | None = Field(default=None, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    dimension_id: uuid.UUID | None = None
    summary: str | None = None


class ResourcePublic(Schema):
    id: uuid.UUID
    title: str
    resource_type: str
    status: str
    author: str | None
    source_url: str | None
    dimension_id: uuid.UUID | None
    summary: str | None
    created_at: datetime


class ResourceNoteCreate(SQLModel):
    content: str = Field(min_length=1)
    page_reference: str | None = Field(default=None, max_length=60)


class ResourceNotePublic(Schema):
    id: uuid.UUID
    resource_id: uuid.UUID
    content: str
    page_reference: str | None
    created_at: datetime
