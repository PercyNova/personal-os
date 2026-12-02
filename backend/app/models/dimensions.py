import uuid
from datetime import date

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable

DEFAULT_DIMENSIONS: list[dict] = [
    {
        "code": "PHY",
        "name": "Physical",
        "description": "Fitness, nutrition, sleep, grooming and energy.",
        "default_categories": ["Fitness", "Nutrition", "Sleep", "Grooming", "Energy"],
    },
    {
        "code": "INT",
        "name": "Intellectual",
        "description": "Learning, knowledge, reasoning and creativity.",
        "default_categories": [
            "Learning",
            "Knowledge",
            "Reasoning",
            "Creativity",
        ],
    },
    {
        "code": "PSY",
        "name": "Psychological",
        "description": "Self-awareness, emotional regulation and confidence.",
        "default_categories": [
            "Self-awareness",
            "Emotional regulation",
            "Confidence",
        ],
    },
    {
        "code": "PRO",
        "name": "Professional",
        "description": "Career, skills, leadership and entrepreneurship.",
        "default_categories": [
            "Career",
            "Skills",
            "Leadership",
            "Entrepreneurship",
        ],
    },
    {
        "code": "FIN",
        "name": "Financial",
        "description": "Budgeting, savings, income and financial literacy.",
        "default_categories": [
            "Budgeting",
            "Savings",
            "Income",
            "Financial literacy",
        ],
    },
    {
        "code": "SOC",
        "name": "Social",
        "description": "Relationships, communication and boundaries.",
        "default_categories": ["Relationships", "Communication", "Boundaries"],
    },
    {
        "code": "LIF",
        "name": "Lifestyle",
        "description": "Environment, independence, organisation and experiences.",
        "default_categories": [
            "Environment",
            "Independence",
            "Organisation",
            "Experiences",
        ],
    },
    {
        "code": "PUR",
        "name": "Purpose",
        "description": "Values, meaning, contribution and direction.",
        "default_categories": ["Values", "Meaning", "Contribution", "Direction"],
    },
]


class LifeDimension(BaseTable, table=True):
    __tablename__ = "life_dimensions"

    code: str = Field(unique=True, max_length=8)
    name: str = Field(max_length=60)
    description: str
    default_categories: list[str] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    position: int = Field(default=0)


class DimensionCategory(BaseTable, table=True):
    __tablename__ = "dimension_categories"
    __table_args__ = (
        UniqueConstraint(
            "user_id", "dimension_id", "name", name="uq_dimension_category_name"
        ),
    )

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    dimension_id: uuid.UUID = Field(
        foreign_key="life_dimensions.id", ondelete="CASCADE", index=True
    )
    name: str = Field(max_length=80)
    description: str | None = None


class Assessment(BaseTable, table=True):
    """A point-in-time measurement. Confirmed rows are immutable; corrections
    supersede them with a new row instead of editing history."""

    __tablename__ = "assessments"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    dimension_id: uuid.UUID = Field(
        foreign_key="life_dimensions.id", ondelete="RESTRICT", index=True
    )
    category_id: uuid.UUID | None = Field(
        default=None, foreign_key="dimension_categories.id", ondelete="SET NULL"
    )
    assessment_type: str = Field(max_length=20)
    score: float | None = None
    unit: str | None = Field(default=None, max_length=40)
    qualitative_notes: str | None = None
    period_start: date | None = None
    period_end: date | None = None
    source: str = Field(default="user", max_length=20)
    status: str = Field(default="confirmed", max_length=20)
    superseded_by_id: uuid.UUID | None = Field(
        default=None, foreign_key="assessments.id", ondelete="SET NULL"
    )
    supersede_reason: str | None = None
