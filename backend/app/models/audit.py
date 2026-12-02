import uuid

from sqlalchemy import JSON, Column
from sqlmodel import Field

from app.models.base import BaseTable


class AuditEvent(BaseTable, table=True):
    __tablename__ = "audit_events"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    entity_type: str = Field(max_length=60, index=True)
    entity_id: uuid.UUID | None = Field(default=None, index=True)
    action: str = Field(max_length=40)
    payload: dict | None = Field(default=None, sa_column=Column(JSON, nullable=True))
