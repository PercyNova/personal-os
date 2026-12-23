import uuid
from datetime import datetime

from pydantic import Field, model_validator

from app.schemas.common import Schema


class ExercisePublic(Schema):
    slug: str
    name: str
    category: str
    equipment: str
    muscle_group: str
    difficulty: str
    alternatives: list[str]


class WorkoutSetCreate(Schema):
    exercise_slug: str = Field(min_length=1, max_length=80)
    exercise_name: str = Field(min_length=1, max_length=180)
    set_number: int = Field(ge=1)
    reps: int | None = Field(default=None, ge=1, le=1000)
    weight_kg: float = Field(default=0, ge=0, le=2000)
    rpe: float | None = Field(default=None, ge=1, le=10)
    distance_km: float | None = Field(default=None, ge=0)
    duration_seconds: int | None = Field(default=None, ge=0)
    set_type: str = Field(default="normal", max_length=30)
    superset_id: str | None = Field(default=None, max_length=80)
    exercise_notes: str | None = None

    @model_validator(mode="after")
    def has_measurement(self):
        if self.reps is None and self.distance_km is None and self.duration_seconds is None:
            raise ValueError("A set must include reps, distance or duration")
        return self


class WorkoutSessionCreate(Schema):
    title: str = Field(min_length=1, max_length=180)
    performed_at: datetime
    duration_minutes: int | None = Field(default=None, ge=1, le=600)
    notes: str | None = None
    sets: list[WorkoutSetCreate] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def unique_set_numbers(self):
        keys = [(item.exercise_slug, item.set_number) for item in self.sets]
        if len(keys) != len(set(keys)):
            raise ValueError("Set numbers must be unique for each exercise")
        return self


class HevyImportSession(Schema):
    external_id: str = Field(min_length=1, max_length=255)
    title: str = Field(min_length=1, max_length=180)
    performed_at: datetime
    duration_minutes: int | None = Field(default=None, ge=1, le=600)
    notes: str | None = None
    sets: list[WorkoutSetCreate] = Field(min_length=1, max_length=200)


class HevyImportRequest(Schema):
    sessions: list[HevyImportSession] = Field(min_length=1, max_length=500)


class HevyImportResult(Schema):
    imported_count: int
    duplicate_count: int


class WorkoutSetPublic(Schema):
    id: uuid.UUID
    exercise_slug: str
    exercise_name: str
    set_number: int
    reps: int | None
    weight_kg: float
    rpe: float | None
    distance_km: float | None
    duration_seconds: int | None
    set_type: str
    superset_id: str | None
    exercise_notes: str | None


class WorkoutSessionPublic(Schema):
    id: uuid.UUID
    title: str
    performed_at: datetime
    duration_minutes: int | None
    notes: str | None
    source: str
    external_id: str | None
    sets: list[WorkoutSetPublic]
    total_volume_kg: float
    created_at: datetime
