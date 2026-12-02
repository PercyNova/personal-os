import uuid
from datetime import date, datetime

from pydantic import Field
from sqlmodel import SQLModel

from app.models.enums import RecommendationStatus, ReviewPeriod
from app.schemas.common import Schema


class CoachRequest(SQLModel):
    focus: str | None = Field(default=None, max_length=500)
    dimension_ids: list[uuid.UUID] = []
    include_journal: bool = False
    max_recommendations: int = Field(default=3, ge=1, le=5)


class EvidenceRef(SQLModel):
    entity_type: str
    entity_id: uuid.UUID
    occurred_on: date | None = None
    summary: str


class RecommendationPublic(Schema):
    id: uuid.UUID
    interaction_id: uuid.UUID | None
    dimension_id: uuid.UUID | None
    goal_id: uuid.UUID | None
    observation: str
    evidence: str
    evidence_refs: list[dict]
    interpretation: str
    recommended_action: str
    expected_outcome: str
    evaluation_period_days: int
    status: str
    decided_at: datetime | None
    decision_note: str | None
    evaluated_at: datetime | None
    evaluation_outcome: str | None
    created_at: datetime


class RecommendationDecision(SQLModel):
    status: RecommendationStatus
    note: str | None = Field(default=None, max_length=1000)


class RecommendationEvaluation(SQLModel):
    outcome: str = Field(min_length=3, max_length=2000)
    status: RecommendationStatus = RecommendationStatus.EVALUATED


class CoachRunResult(SQLModel):
    interaction_id: uuid.UUID | None
    provider: str
    model: str
    ai_mode: str
    available: bool
    message: str
    recommendations: list[RecommendationPublic] = []


class ReviewCreate(SQLModel):
    period_type: ReviewPeriod
    period_start: date
    period_end: date


class ReviewPublic(Schema):
    id: uuid.UUID
    period_type: str
    period_start: date
    period_end: date
    summary: str
    findings: list[dict]
    status: str
    created_at: datetime


class ContextPreview(SQLModel):
    ai_mode: str
    includes_journal: bool
    dimension_count: int
    active_goal_count: int
    habit_count: int
    journal_entry_count: int
    recommendation_count: int
    generated_at: datetime
