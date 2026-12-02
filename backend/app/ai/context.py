from dataclasses import dataclass, field
from datetime import date, timedelta

from sqlmodel import Session, select

from app.core.config import Settings
from app.models import (
    Assessment,
    CoachingRecommendation,
    Goal,
    Habit,
    HabitLog,
    IdentityAttribute,
    JournalEntry,
    LifeDimension,
    Milestone,
    PersonalProfile,
    PersonalValue,
    User,
)
from app.models.enums import (
    GoalStatus,
    MilestoneStatus,
    RecommendationStatus,
    VerificationStatus,
)
from app.schemas.coach import CoachRequest
from app.services import settings as settings_service
from app.services.habits import compute_stats

ACTIVE_GOALS = (GoalStatus.PLANNED, GoalStatus.ACTIVE)
STALE_RECOMMENDATIONS = (
    RecommendationStatus.PROPOSED,
    RecommendationStatus.ACCEPTED,
    RecommendationStatus.IN_PROGRESS,
)


@dataclass
class CoachContext:
    payload: dict
    evidence: dict[tuple[str, str], dict] = field(default_factory=dict)
    includes_journal: bool = False

    def add_evidence(self, entity_type: str, entity_id, summary: str, on: date | None):
        self.evidence[(entity_type, str(entity_id))] = {
            "entity_type": entity_type,
            "entity_id": str(entity_id),
            "occurred_on": on.isoformat() if on else None,
            "summary": summary,
        }


def build_coach_context(
    session: Session,
    user: User,
    request: CoachRequest,
    config: Settings,
) -> CoachContext:
    today = date.today()
    user_settings = settings_service.get_or_create(session, user)
    context = CoachContext(payload={})

    profile = session.exec(
        select(PersonalProfile).where(PersonalProfile.user_id == user.id)
    ).first()
    context.payload["profile"] = {
        "current_identity": profile.current_identity_statement if profile else None,
        "desired_identity": profile.desired_identity_statement if profile else None,
        "timezone": profile.timezone if profile else None,
    }

    attributes = session.exec(
        select(IdentityAttribute).where(
            IdentityAttribute.user_id == user.id,
            IdentityAttribute.verification_status == VerificationStatus.CONFIRMED,
        )
    ).all()
    context.payload["identity_attributes"] = [
        {"category": row.category, "statement": row.statement} for row in attributes
    ]
    for row in attributes:
        context.add_evidence(
            "identity_attribute",
            row.id,
            f"{row.category}: {row.statement}",
            row.established_at,
        )

    values = session.exec(
        select(PersonalValue).where(
            PersonalValue.user_id == user.id, PersonalValue.status == "active"
        )
    ).all()
    context.payload["values"] = [
        {"name": row.name, "priority": row.priority} for row in values
    ]

    dimensions = session.exec(
        select(LifeDimension).order_by(LifeDimension.position)
    ).all()
    dimension_code = {row.id: row.code for row in dimensions}
    assessments = session.exec(
        select(Assessment)
        .where(Assessment.user_id == user.id)
        .order_by(Assessment.created_at.desc())
    ).all()
    latest_by_dimension: dict = {}
    for row in assessments:
        latest_by_dimension.setdefault(row.dimension_id, row)
    context.payload["dimensions"] = [
        {
            "code": row.code,
            "name": row.name,
            "latest_score": latest_by_dimension.get(row.id).score
            if latest_by_dimension.get(row.id)
            else None,
        }
        for row in dimensions
    ]
    for dimension_id, row in latest_by_dimension.items():
        context.add_evidence(
            "assessment",
            row.id,
            f"{dimension_code.get(dimension_id, 'unknown')} assessment score {row.score}",
            row.period_end or row.created_at.date(),
        )

    goals = session.exec(
        select(Goal).where(Goal.user_id == user.id, Goal.status.in_(ACTIVE_GOALS))
    ).all()
    context.payload["goals"] = [
        {
            "id": str(goal.id),
            "title": goal.title,
            "status": goal.status,
            "priority": goal.priority,
            "dimension": dimension_code.get(goal.dimension_id),
            "target_date": goal.target_date.isoformat() if goal.target_date else None,
            "baseline_value": goal.baseline_value,
            "target_value": goal.target_value,
            "current_value": goal.current_value,
        }
        for goal in goals
    ]
    for goal in goals:
        context.add_evidence(
            "goal", goal.id, f"Goal '{goal.title}' is {goal.status}", goal.start_date
        )

    goal_ids = [goal.id for goal in goals]
    if goal_ids:
        milestones = session.exec(
            select(Milestone).where(
                Milestone.goal_id.in_(goal_ids),
                Milestone.status.in_(
                    (MilestoneStatus.PENDING, MilestoneStatus.IN_PROGRESS)
                ),
            )
        ).all()
        context.payload["open_milestones"] = [
            {
                "id": str(row.id),
                "goal_id": str(row.goal_id),
                "title": row.title,
                "due_date": row.due_date.isoformat() if row.due_date else None,
            }
            for row in milestones
        ]
        for row in milestones:
            context.add_evidence(
                "milestone", row.id, f"Open milestone '{row.title}'", row.due_date
            )

    habits = session.exec(
        select(Habit).where(Habit.user_id == user.id, Habit.is_active == True)  # noqa: E712
    ).all()
    window_start = today - timedelta(days=27)
    habit_payload = []
    for habit in habits:
        logs = list(
            session.exec(
                select(HabitLog).where(
                    HabitLog.habit_id == habit.id,
                    HabitLog.log_date >= window_start,
                    HabitLog.log_date <= today,
                )
            ).all()
        )
        stats = compute_stats(habit, logs, window_start, today)
        habit_payload.append(
            {
                "id": str(habit.id),
                "title": habit.title,
                "schedule": habit.schedule_type,
                "target_frequency": habit.target_frequency,
                "dimension": dimension_code.get(habit.dimension_id),
                "stats_28d": {
                    "expected": stats["expected"],
                    "completed": stats["completed"],
                    "partial": stats["partial"],
                    "skipped": stats["skipped"],
                    "missed": stats["missed"],
                    "adherence_percent": stats["adherence_percent"],
                    "current_streak": stats["current_streak"],
                },
                "last_log_date": logs[0].log_date.isoformat() if logs else None,
            }
        )
        context.add_evidence(
            "habit",
            habit.id,
            (
                f"Habit '{habit.title}': {stats['completed']}/{stats['expected']} "
                f"scheduled occurrences completed in the last 28 days, "
                f"{stats['skipped']} skipped"
            ),
            today,
        )
    context.payload["habits"] = habit_payload

    if request.include_journal:
        allowed = (
            config.AI_SEND_JOURNAL
            and user_settings.allow_journal_ai
            and user_settings.ai_mode != "disabled"
        )
        if allowed:
            entries = session.exec(
                select(JournalEntry)
                .where(
                    JournalEntry.user_id == user.id,
                    JournalEntry.ai_processing_allowed == True,  # noqa: E712
                    JournalEntry.entry_date >= today - timedelta(days=30),
                )
                .order_by(JournalEntry.entry_date.desc())
                .limit(20)
            ).all()
            context.payload["journal_entries"] = [
                {
                    "id": str(entry.id),
                    "entry_date": entry.entry_date.isoformat(),
                    "entry_type": entry.entry_type,
                    "mood": entry.mood,
                    "content": entry.content[:2000],
                }
                for entry in entries
            ]
            for entry in entries:
                context.add_evidence(
                    "journal_entry",
                    entry.id,
                    f"Journal entry ({entry.entry_type}) on {entry.entry_date}",
                    entry.entry_date,
                )
            context.includes_journal = True

    prior = session.exec(
        select(CoachingRecommendation)
        .where(
            CoachingRecommendation.user_id == user.id,
            CoachingRecommendation.status.in_(STALE_RECOMMENDATIONS),
        )
        .order_by(CoachingRecommendation.created_at.desc())
        .limit(20)
    ).all()
    context.payload["open_recommendations"] = [
        {
            "id": str(row.id),
            "status": row.status,
            "recommended_action": row.recommended_action,
            "created_at": row.created_at.date().isoformat(),
        }
        for row in prior
    ]
    for row in prior:
        context.add_evidence(
            "recommendation",
            row.id,
            f"Recommendation ({row.status}): {row.recommended_action}",
            row.created_at.date(),
        )

    if request.dimension_ids:
        wanted = set(request.dimension_ids)
        context.payload["focus_dimensions"] = [
            row.code for row in dimensions if row.id in wanted
        ]
    if request.focus:
        context.payload["focus"] = request.focus
    context.payload["today"] = today.isoformat()
    context.payload["max_recommendations"] = request.max_recommendations
    return context
