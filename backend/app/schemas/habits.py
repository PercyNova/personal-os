import uuid
from datetime import date, datetime

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.models.enums import HabitLogStatus, ScheduleType
from app.schemas.common import Schema


class HabitCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    dimension_id: uuid.UUID | None = None
    schedule_type: ScheduleType = ScheduleType.DAILY
    target_frequency: int = Field(default=1, ge=1, le=7)
    period: str = Field(default="day", pattern="^(day|week)$")
    days_of_week: list[int] | None = None
    start_date: date | None = None
    end_date: date | None = None
    reminder_time: str | None = Field(default=None, pattern="^([01]\\d|2[0-3]):[0-5]\\d$")

    @model_validator(mode="after")
    def _schedule_is_coherent(self):
        if self.schedule_type == ScheduleType.CUSTOM:
            if not self.days_of_week:
                raise ValueError("Custom schedules need at least one weekday")
            if any(day < 0 or day > 6 for day in self.days_of_week):
                raise ValueError("Weekdays must be between 0 (Monday) and 6")
        if self.schedule_type == ScheduleType.WEEKLY and self.period != "week":
            raise ValueError("Weekly schedules must use the week period")
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date must be on or before end_date")
        return self


class HabitUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    dimension_id: uuid.UUID | None = None
    schedule_type: ScheduleType | None = None
    target_frequency: int | None = Field(default=None, ge=1, le=7)
    period: str | None = Field(default=None, pattern="^(day|week)$")
    days_of_week: list[int] | None = None
    start_date: date | None = None
    end_date: date | None = None
    is_active: bool | None = None
    reminder_time: str | None = None


class HabitPublic(Schema):
    id: uuid.UUID
    title: str
    description: str | None
    dimension_id: uuid.UUID | None
    schedule_type: str
    target_frequency: int
    period: str
    days_of_week: list[int] | None
    start_date: date | None
    end_date: date | None
    is_active: bool
    reminder_time: str | None
    created_at: datetime


class HabitLogCreate(SQLModel):
    log_date: date
    status: HabitLogStatus = HabitLogStatus.COMPLETED
    value: float | None = Field(default=None, ge=0)
    note: str | None = None
    skip_reason: str | None = None

    @model_validator(mode="after")
    def _skip_needs_context(self):
        if self.status == HabitLogStatus.SKIPPED and not self.skip_reason:
            raise ValueError("Skipped activities need a short reason")
        return self


class HabitLogPublic(Schema):
    id: uuid.UUID
    habit_id: uuid.UUID
    log_date: date
    status: str
    value: float | None
    note: str | None
    skip_reason: str | None
    created_at: datetime


class HabitStats(SQLModel):
    habit_id: uuid.UUID
    window_start: date
    window_end: date
    expected: int
    completed: int
    partial: int
    skipped: int
    missed: int
    adherence_percent: float
    current_streak: int
    longest_streak: int


class HabitWithStats(HabitPublic):
    stats: HabitStats | None = None
    today_status: str | None = None
