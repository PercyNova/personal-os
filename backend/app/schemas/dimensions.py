import uuid
from datetime import date, datetime

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.models.enums import AssessmentType, AttributeSource
from app.schemas.common import Schema


class LifeDimensionPublic(Schema):
    id: uuid.UUID
    code: str
    name: str
    description: str
    default_categories: list[str]
    position: int


class DimensionCategoryCreate(SQLModel):
    dimension_id: uuid.UUID
    name: str = Field(min_length=1, max_length=80)
    description: str | None = None


class DimensionCategoryPublic(Schema):
    id: uuid.UUID
    dimension_id: uuid.UUID
    name: str
    description: str | None


class AssessmentCreate(SQLModel):
    dimension_id: uuid.UUID
    category_id: uuid.UUID | None = None
    assessment_type: AssessmentType
    score: float | None = None
    unit: str | None = Field(default=None, max_length=40)
    qualitative_notes: str | None = None
    period_start: date | None = None
    period_end: date | None = None
    source: AttributeSource = AttributeSource.USER

    @model_validator(mode="after")
    def _require_definition(self):
        if self.assessment_type != AssessmentType.QUALITATIVE and self.score is None:
            raise ValueError("A numeric score is required for this assessment type")
        if self.assessment_type == AssessmentType.NUMERIC and not self.unit:
            raise ValueError("A numeric assessment needs an explicit unit")
        if (
            self.period_start
            and self.period_end
            and self.period_start > self.period_end
        ):
            raise ValueError("period_start must be on or before period_end")
        return self


class AssessmentRevise(SQLModel):
    score: float | None = None
    qualitative_notes: str | None = None
    unit: str | None = None
    reason: str = Field(min_length=3, max_length=500)


class AssessmentPublic(Schema):
    id: uuid.UUID
    dimension_id: uuid.UUID
    category_id: uuid.UUID | None
    assessment_type: str
    score: float | None
    unit: str | None
    qualitative_notes: str | None
    period_start: date | None
    period_end: date | None
    source: str
    status: str
    superseded_by_id: uuid.UUID | None
    supersede_reason: str | None
    created_at: datetime
