import uuid
from datetime import date, datetime

from pydantic import Field
from sqlmodel import SQLModel

from app.models.enums import (
    AttributeCategory,
    RecordStatus,
    VerificationStatus,
)
from app.schemas.common import Schema


class ProfileUpdate(SQLModel):
    display_name: str | None = Field(default=None, max_length=120)
    timezone: str | None = Field(default=None, max_length=64)
    current_identity_statement: str | None = None
    desired_identity_statement: str | None = None
    onboarding_step: int | None = Field(default=None, ge=0, le=20)


class ProfilePublic(Schema):
    id: uuid.UUID
    display_name: str | None
    timezone: str
    current_identity_statement: str | None
    desired_identity_statement: str | None
    onboarding_step: int
    onboarding_completed_at: date | None
    created_at: datetime
    updated_at: datetime


class IdentityAttributeCreate(SQLModel):
    category: AttributeCategory
    statement: str = Field(min_length=1, max_length=500)
    description: str | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    evidence: str | None = None
    established_at: date | None = None


class IdentityAttributeUpdate(SQLModel):
    statement: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    evidence: str | None = None
    verification_status: VerificationStatus | None = None
    status: RecordStatus | None = None


class IdentityAttributePublic(Schema):
    id: uuid.UUID
    category: str
    statement: str
    description: str | None
    source: str
    confidence: float | None
    verification_status: str
    status: str
    evidence: str | None
    established_at: date | None
    superseded_by_id: uuid.UUID | None
    created_at: datetime


class PersonalValueCreate(SQLModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = None
    priority: int = Field(default=3, ge=1, le=5)


class PersonalValueUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    priority: int | None = Field(default=None, ge=1, le=5)
    status: RecordStatus | None = None


class PersonalValuePublic(Schema):
    id: uuid.UUID
    name: str
    description: str | None
    priority: int
    status: str
    created_at: datetime


class IdentityAttributeSuggestion(SQLModel):
    category: AttributeCategory
    statement: str
    rationale: str
