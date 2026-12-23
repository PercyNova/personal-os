import uuid
from datetime import datetime
from typing import Literal

from pydantic import Field as PydanticField
from sqlmodel import SQLModel

from app.schemas.common import Schema

MetricType = Literal[
    "weight_kg", "sleep_hours", "waist_cm", "resting_heart_rate_bpm",
    "systolic_bp", "diastolic_bp", "steps", "water_ml",
]


class HealthProfileUpdate(SQLModel):
    height_cm: float | None = PydanticField(default=None, gt=0, le=300)
    goal_weight_kg: float | None = PydanticField(default=None, gt=0, le=500)


class HealthProfilePublic(Schema):
    height_cm: float | None
    goal_weight_kg: float | None


class HealthMetricCreate(SQLModel):
    metric_type: MetricType
    value: float = PydanticField(ge=0)
    recorded_at: datetime
    notes: str | None = None


class HealthMetricPublic(Schema):
    id: uuid.UUID
    metric_type: str
    value: float
    unit: str
    recorded_at: datetime
    notes: str | None


class WorkoutSummary(SQLModel):
    title: str
    performed_at: datetime
    duration_minutes: int | None


class HealthOverview(Schema):
    profile: HealthProfilePublic
    latest_weight: HealthMetricPublic | None
    weight_history: list[HealthMetricPublic]
    latest_sleep: HealthMetricPublic | None
    average_sleep_7d: float | None
    average_resting_heart_rate_7d: float | None
    last_workout: WorkoutSummary | None
