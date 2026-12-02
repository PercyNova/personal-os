import uuid
from datetime import date

from sqlmodel import SQLModel

from app.schemas.goals import GoalPublic, MilestonePublic


class DimensionScore(SQLModel):
    dimension_id: uuid.UUID
    code: str
    name: str
    latest_score: float | None
    previous_score: float | None
    delta: float | None
    active_goals: int
    active_habits: int
    adherence_7d: float | None


class DashboardSummary(SQLModel):
    as_of: date
    active_goals: int
    pending_recommendations: int
    journal_logged_today: bool
    habits_due_today: int
    habits_completed_today: int
    consistency_7d: float
    dimensions: list[DimensionScore]
    upcoming_milestones: list[MilestonePublic]
    focus_goals: list[GoalPublic]


class TrendPoint(SQLModel):
    period_start: date
    expected: int
    completed: int
    adherence_percent: float


class ProgressReport(SQLModel):
    period_start: date
    period_end: date
    habit_trend: list[TrendPoint]
    goals_completed: int
    goals_active: int
    journal_entries: int
    recommendations_accepted: int
    recommendations_evaluated: int
    dimension_changes: list[DimensionScore]
