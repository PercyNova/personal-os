from datetime import UTC, datetime

from sqlmodel import Session, select

from app.models import (
    Assessment,
    AuditEvent,
    CoachingRecommendation,
    DimensionCategory,
    Goal,
    Habit,
    HabitGoalLink,
    HabitLog,
    IdentityAttribute,
    JournalEntry,
    JournalEntryDimension,
    LifeProject,
    Milestone,
    PersonalProfile,
    PersonalValue,
    ProjectGoalLink,
    ProjectTask,
    Resource,
    ResourceNote,
    Review,
    User,
    UserSettings,
)


def _all(session: Session, model, user_id):
    return list(
        session.exec(select(model).where(model.user_id == user_id)).all()  # type: ignore[attr-defined]
    )


def export_user_data(session: Session, user: User) -> dict:
    """Full personal export. Journal content is included because it belongs to
    the individual; nothing here is sent anywhere."""
    profile = session.exec(
        select(PersonalProfile).where(PersonalProfile.user_id == user.id)
    ).first()
    settings_row = session.exec(
        select(UserSettings).where(UserSettings.user_id == user.id)
    ).first()

    entries = _all(session, JournalEntry, user.id)
    entry_ids = [entry.id for entry in entries]
    entry_links = (
        session.exec(
            select(JournalEntryDimension).where(
                JournalEntryDimension.entry_id.in_(entry_ids)
            )
        ).all()
        if entry_ids
        else []
    )

    projects = _all(session, LifeProject, user.id)
    project_ids = [project.id for project in projects]
    tasks = (
        session.exec(
            select(ProjectTask).where(ProjectTask.project_id.in_(project_ids))
        ).all()
        if project_ids
        else []
    )
    project_links = (
        session.exec(
            select(ProjectGoalLink).where(ProjectGoalLink.project_id.in_(project_ids))
        ).all()
        if project_ids
        else []
    )

    habits = _all(session, Habit, user.id)
    habit_ids = [habit.id for habit in habits]
    habit_logs = (
        session.exec(select(HabitLog).where(HabitLog.habit_id.in_(habit_ids))).all()
        if habit_ids
        else []
    )
    habit_links = (
        session.exec(select(HabitGoalLink).where(HabitGoalLink.habit_id.in_(habit_ids))).all()
        if habit_ids
        else []
    )

    resources = _all(session, Resource, user.id)
    resource_ids = [resource.id for resource in resources]
    notes = (
        session.exec(
            select(ResourceNote).where(ResourceNote.resource_id.in_(resource_ids))
        ).all()
        if resource_ids
        else []
    )

    goals = _all(session, Goal, user.id)
    goal_ids = [goal.id for goal in goals]
    milestones = (
        session.exec(select(Milestone).where(Milestone.goal_id.in_(goal_ids))).all()
        if goal_ids
        else []
    )

    def dump(rows) -> list[dict]:
        return [row.model_dump(mode="json") for row in rows]

    return {
        "exported_at": datetime.now(UTC).isoformat(),
        "format_version": 1,
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "created_at": user.created_at.isoformat(),
        },
        "profile": profile.model_dump(mode="json") if profile else None,
        "settings": settings_row.model_dump(mode="json") if settings_row else None,
        "identity_attributes": dump(_all(session, IdentityAttribute, user.id)),
        "personal_values": dump(_all(session, PersonalValue, user.id)),
        "dimension_categories": dump(_all(session, DimensionCategory, user.id)),
        "assessments": dump(_all(session, Assessment, user.id)),
        "goals": dump(goals),
        "milestones": dump(milestones),
        "habits": dump(habits),
        "habit_logs": dump(habit_logs),
        "habit_goal_links": dump(habit_links),
        "journal_entries": dump(entries),
        "journal_entry_dimensions": dump(entry_links),
        "projects": dump(projects),
        "project_tasks": dump(tasks),
        "project_goal_links": dump(project_links),
        "resources": dump(resources),
        "resource_notes": dump(notes),
        "recommendations": dump(_all(session, CoachingRecommendation, user.id)),
        "reviews": dump(_all(session, Review, user.id)),
        "audit_events": dump(_all(session, AuditEvent, user.id)),
    }
