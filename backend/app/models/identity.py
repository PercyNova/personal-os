import uuid
from datetime import date

from sqlmodel import Field

from app.models.base import BaseTable


class PersonalProfile(BaseTable, table=True):
    __tablename__ = "personal_profiles"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", unique=True)
    display_name: str | None = Field(default=None, max_length=120)
    timezone: str = Field(default="Africa/Johannesburg", max_length=64)
    current_identity_statement: str | None = None
    desired_identity_statement: str | None = None
    onboarding_step: int = 0
    onboarding_completed_at: date | None = None


class IdentityAttribute(BaseTable, table=True):
    __tablename__ = "identity_attributes"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    category: str = Field(max_length=40, index=True)
    statement: str = Field(max_length=500)
    description: str | None = None
    source: str = Field(default="user", max_length=20)
    confidence: float | None = Field(default=None, ge=0, le=1)
    verification_status: str = Field(default="unverified", max_length=20)
    status: str = Field(default="active", max_length=20)
    evidence: str | None = None
    established_at: date | None = None
    superseded_by_id: uuid.UUID | None = Field(
        default=None, foreign_key="identity_attributes.id", ondelete="SET NULL"
    )


class PersonalValue(BaseTable, table=True):
    __tablename__ = "personal_values"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    name: str = Field(max_length=120)
    description: str | None = None
    priority: int = Field(default=3, ge=1, le=5)
    status: str = Field(default="active", max_length=20)
