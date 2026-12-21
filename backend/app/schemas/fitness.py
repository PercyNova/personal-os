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
    reps: int = Field(ge=1, le=1000)
    weight_kg: float = Field(default=0, ge=0, le=2000)
    rpe: float | None = Field(default=None, ge=1, le=10)


class WorkoutSessionCreate(Schema):
    title: str = Field(min_length=1, max_length=180)
    performed_at: datetime
    duration_minutes: int | None = Field(default=None, ge=1, le=600)
    notes: str | None = None
    sets: list[WorkoutSetCreate] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def unique_set_numbers(self):
        keys = [(item.exercise_slug, item.set_number) for item in self.sets]
        if len(keys) != len(set(keys)):
            raise ValueError("Set numbers must be unique for each exercise")
        return self


class WorkoutSetPublic(Schema):
    id: uuid.UUID
    exercise_slug: str
    exercise_name: str
    set_number: int
    reps: int
    weight_kg: float
    rpe: float | None


class WorkoutSessionPublic(Schema):
    id: uuid.UUID
    title: str
    performed_at: datetime
    duration_minutes: int | None
    notes: str | None
    sets: list[WorkoutSetPublic]
    total_volume_kg: float
    created_at: datetime
