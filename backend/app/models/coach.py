import uuid
from datetime import date, datetime

from sqlalchemy import JSON, Column
from sqlmodel import Field

from app.models.base import BaseTable


class AIInteraction(BaseTable, table=True):
    __tablename__ = "ai_interactions"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    session_id: uuid.UUID = Field(default_factory=uuid.uuid4, index=True)
    provider: str = Field(max_length=60)
    model: str = Field(max_length=120)
    prompt: str
    response: str
    context_reference: dict | None = Field(
        default=None, sa_column=Column(JSON, nullable=True)
    )
    failure_reason: str | None = None


class CoachingRecommendation(BaseTable, table=True):
    """An AI proposal. Nothing here becomes a commitment until the individual
    moves it to `accepted`."""

    __tablename__ = "coaching_recommendations"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    interaction_id: uuid.UUID | None = Field(
        default=None, foreign_key="ai_interactions.id", ondelete="SET NULL"
    )
    dimension_id: uuid.UUID | None = Field(
        default=None, foreign_key="life_dimensions.id", ondelete="SET NULL"
    )
    goal_id: uuid.UUID | None = Field(
        default=None, foreign_key="goals.id", ondelete="SET NULL"
    )
    observation: str
    evidence: str
    evidence_refs: list[dict] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    interpretation: str
    recommended_action: str
    expected_outcome: str
    evaluation_period_days: int = Field(default=14, ge=1)
    status: str = Field(default="proposed", max_length=20, index=True)
    decided_at: datetime | None = None
    decision_note: str | None = None
    evaluated_at: datetime | None = None
    evaluation_outcome: str | None = None


class Review(BaseTable, table=True):
    __tablename__ = "reviews"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    period_type: str = Field(max_length=20)
    period_start: date
    period_end: date
    summary: str
    findings: list[dict] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    status: str = Field(default="draft", max_length=20)
