import uuid
from datetime import datetime

from sqlmodel import Field

from app.models.base import BaseTable


class HealthProfile(BaseTable, table=True):
    __tablename__ = "health_profiles"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", unique=True, index=True)
    height_cm: float | None = Field(default=None, gt=0, le=300)
    goal_weight_kg: float | None = Field(default=None, gt=0, le=500)


class HealthMetric(BaseTable, table=True):
    __tablename__ = "health_metrics"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    metric_type: str = Field(max_length=40, index=True)
    value: float = Field(ge=0)
    unit: str = Field(max_length=20)
    recorded_at: datetime = Field(index=True)
    notes: str | None = None
