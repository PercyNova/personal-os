from collections import defaultdict
from datetime import date, timedelta

from sqlmodel import Session, func, select

from app.models import (
    Assessment,
    CoachingRecommendation,
    Goal,
    Habit,
    HabitLog,
    JournalEntry,
    LifeDimension,
    Milestone,
    User,
)
from app.models.enums import (
    GoalStatus,
    HabitLogStatus,
    MilestoneStatus,
    RecommendationStatus,
)
from app.services.habits import compute_stats, expected_dates

ACTIVE_GOAL_STATUSES = (GoalStatus.PLANNED, GoalStatus.ACTIVE)


def _dimensions(session: Session) -> list[LifeDimension]:
    return list(
        session.exec(select(LifeDimension).order_by(LifeDimension.position)).all()
    )


def _assessments_by_dimension(session: Session, user_id) -> dict:
    rows = session.exec(
        select(Assessment)
        .where(Assessment.user_id == user_id)
        .order_by(Assessment.created_at.desc())
    ).all()
    grouped: dict = defaultdict(list)
    for row in rows:
        grouped[row.dimension_id].append(row)
    return grouped


def dimension_scores(session: Session, user: User, as_of: date) -> list[dict]:
    assessments = _assessments_by_dimension(session, user.id)
    goals = session.exec(
        select(Goal).where(
            Goal.user_id == user.id, Goal.status.in_(ACTIVE_GOAL_STATUSES)
        )
    ).all()
    habits = session.exec(
        select(Habit).where(Habit.user_id == user.id, Habit.is_active == True)  # noqa: E712
    ).all()
    goals_by_dim: dict = defaultdict(int)
    for goal in goals:
        if goal.dimension_id:
            goals_by_dim[goal.dimension_id] += 1
    habits_by_dim: dict = defaultdict(list)
    for habit in habits:
        if habit.dimension_id:
            habits_by_dim[habit.dimension_id].append(habit)

    results = []
    for dimension in _dimensions(session):
        history = assessments.get(dimension.id, [])
        scored = [row for row in history if row.score is not None]
        latest = scored[0].score if scored else None
        previous = scored[1].score if len(scored) > 1 else None
        adherence = None
        dim_habits = habits_by_dim.get(dimension.id, [])
        if dim_habits:
            adherence = _average_adherence(
                session, dim_habits, as_of - timedelta(days=6), as_of
            )
        results.append(
            {
                "dimension_id": dimension.id,
                "code": dimension.code,
                "name": dimension.name,
                "latest_score": latest,
                "previous_score": previous,
                "delta": round(latest - previous, 2)
                if latest is not None and previous is not None
                else None,
                "active_goals": goals_by_dim.get(dimension.id, 0),
                "active_habits": len(dim_habits),
                "adherence_7d": adherence,
            }
        )
    return results


def _average_adherence(
    session: Session, habits: list[Habit], start: date, end: date
) -> float:
    if not habits:
        return 0.0
    totals = []
    for habit in habits:
        logs = _logs_for(session, habit.id, start, end)
        stats = compute_stats(habit, logs, start, end)
        if stats["expected"]:
            totals.append(stats["adherence_percent"])
    return round(sum(totals) / len(totals), 1) if totals else 0.0


def _logs_for(session: Session, habit_id, start: date, end: date) -> list[HabitLog]:
    return list(
        session.exec(
            select(HabitLog).where(
                HabitLog.habit_id == habit_id,
                HabitLog.log_date >= start,
                HabitLog.log_date <= end,
            )
        ).all()
    )


def dashboard(session: Session, user: User, as_of: date) -> dict:
    active_goals = session.exec(
        select(Goal).where(
            Goal.user_id == user.id, Goal.status.in_(ACTIVE_GOAL_STATUSES)
        )
    ).all()
    pending = session.exec(
        select(func.count())
        .select_from(CoachingRecommendation)
        .where(
            CoachingRecommendation.user_id == user.id,
            CoachingRecommendation.status == RecommendationStatus.PROPOSED,
        )
    ).one()

    habits = session.exec(
        select(Habit).where(Habit.user_id == user.id, Habit.is_active == True)  # noqa: E712
    ).all()
    due_today = [h for h in habits if as_of in expected_dates(h, as_of, as_of)]
    completed_today = 0
    for habit in due_today:
        logs = _logs_for(session, habit.id, as_of, as_of)
        if any(
            log.status in (HabitLogStatus.COMPLETED, HabitLogStatus.PARTIAL)
            for log in logs
        ):
            completed_today += 1

    journal_today = session.exec(
        select(JournalEntry).where(
            JournalEntry.user_id == user.id, JournalEntry.entry_date == as_of
        )
    ).first()

    milestones = session.exec(
        select(Milestone)
        .join(Goal, Goal.id == Milestone.goal_id)
        .where(
            Goal.user_id == user.id,
            Milestone.status.in_((MilestoneStatus.PENDING, MilestoneStatus.IN_PROGRESS)),
            Milestone.due_date.is_not(None),
        )
        .order_by(Milestone.due_date)
        .limit(5)
    ).all()

    focus = sorted(
        active_goals, key=lambda goal: (goal.priority, goal.target_date or date.max)
    )[:5]

    return {
        "as_of": as_of,
        "active_goals": len(active_goals),
        "pending_recommendations": pending,
        "journal_logged_today": journal_today is not None,
        "habits_due_today": len(due_today),
        "habits_completed_today": completed_today,
        "consistency_7d": _average_adherence(
            session, habits, as_of - timedelta(days=6), as_of
        ),
        "dimensions": dimension_scores(session, user, as_of),
        "upcoming_milestones": milestones,
        "focus_goals": focus,
    }


def progress_report(
    session: Session, user: User, start: date, end: date
) -> dict:
    habits = session.exec(
        select(Habit).where(Habit.user_id == user.id, Habit.is_active == True)  # noqa: E712
    ).all()

    trend = []
    cursor = start
    while cursor <= end:
        week_end = min(cursor + timedelta(days=6), end)
        expected = completed = 0
        for habit in habits:
            logs = _logs_for(session, habit.id, cursor, week_end)
            stats = compute_stats(habit, logs, cursor, week_end)
            expected += stats["expected"]
            completed += stats["completed"]
        trend.append(
            {
                "period_start": cursor,
                "expected": expected,
                "completed": completed,
                "adherence_percent": round(completed / expected * 100, 1)
                if expected
                else 0.0,
            }
        )
        cursor = week_end + timedelta(days=1)

    goals_completed = session.exec(
        select(func.count())
        .select_from(Goal)
        .where(
            Goal.user_id == user.id,
            Goal.status == GoalStatus.COMPLETED,
            Goal.completed_at.is_not(None),
        )
    ).one()
    goals_active = session.exec(
        select(func.count())
        .select_from(Goal)
        .where(Goal.user_id == user.id, Goal.status.in_(ACTIVE_GOAL_STATUSES))
    ).one()
    journal_entries = session.exec(
        select(func.count())
        .select_from(JournalEntry)
        .where(
            JournalEntry.user_id == user.id,
            JournalEntry.entry_date >= start,
            JournalEntry.entry_date <= end,
        )
    ).one()
    accepted = session.exec(
        select(func.count())
        .select_from(CoachingRecommendation)
        .where(
            CoachingRecommendation.user_id == user.id,
            CoachingRecommendation.status.in_(
                (
                    RecommendationStatus.ACCEPTED,
                    RecommendationStatus.SCHEDULED,
                    RecommendationStatus.IN_PROGRESS,
                    RecommendationStatus.EVALUATED,
                )
            ),
        )
    ).one()
    evaluated = session.exec(
        select(func.count())
        .select_from(CoachingRecommendation)
        .where(
            CoachingRecommendation.user_id == user.id,
            CoachingRecommendation.status == RecommendationStatus.EVALUATED,
        )
    ).one()

    return {
        "period_start": start,
        "period_end": end,
        "habit_trend": trend,
        "goals_completed": goals_completed,
        "goals_active": goals_active,
        "journal_entries": journal_entries,
        "recommendations_accepted": accepted,
        "recommendations_evaluated": evaluated,
        "dimension_changes": dimension_scores(session, user, end),
    }
