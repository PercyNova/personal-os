from collections.abc import Iterable
from datetime import date, timedelta

from app.models import Habit, HabitLog
from app.models.enums import HabitLogStatus, ScheduleType

PARTIAL_CREDIT = 0.5


def expected_dates(habit: Habit, start: date, end: date) -> list[date]:
    """Dates on which the habit was scheduled, clipped to its active lifetime."""
    first = max(start, habit.start_date or start)
    last = min(end, habit.end_date or end)
    if first > last:
        return []

    if habit.schedule_type == ScheduleType.WEEKLY:
        weeks = ((last - first).days // 7) + 1
        return [first + timedelta(days=7 * week) for week in range(weeks)]

    weekdays = None
    if habit.schedule_type == ScheduleType.CUSTOM:
        weekdays = set(habit.days_of_week or [])

    days: list[date] = []
    cursor = first
    while cursor <= last:
        if weekdays is None or cursor.weekday() in weekdays:
            days.append(cursor)
        cursor += timedelta(days=1)
    return days


def _status_by_date(logs: Iterable[HabitLog]) -> dict[date, str]:
    return {log.log_date: log.status for log in logs}


def compute_stats(habit: Habit, logs: list[HabitLog], start: date, end: date):
    expected = expected_dates(habit, start, end)
    statuses = _status_by_date(logs)

    completed = sum(
        1 for day in expected if statuses.get(day) == HabitLogStatus.COMPLETED
    )
    partial = sum(
        1 for day in expected if statuses.get(day) == HabitLogStatus.PARTIAL
    )
    skipped = sum(
        1 for day in expected if statuses.get(day) == HabitLogStatus.SKIPPED
    )
    missed = sum(
        1 for day in expected if statuses.get(day) in (None, HabitLogStatus.MISSED)
    )

    # Skips are neutral: a legitimate interruption must not erase progress.
    denominator = max(len(expected) - skipped, 0)
    credit = completed + (partial * PARTIAL_CREDIT)
    adherence = round(min(credit / denominator * 100, 100.0), 1) if denominator else 0.0

    current_streak = 0
    for day in reversed(expected):
        status = statuses.get(day)
        if status == HabitLogStatus.SKIPPED:
            continue
        if status in (HabitLogStatus.COMPLETED, HabitLogStatus.PARTIAL):
            current_streak += 1
            continue
        break

    longest_streak = 0
    running = 0
    for day in expected:
        status = statuses.get(day)
        if status == HabitLogStatus.SKIPPED:
            continue
        if status in (HabitLogStatus.COMPLETED, HabitLogStatus.PARTIAL):
            running += 1
            longest_streak = max(longest_streak, running)
        else:
            running = 0

    return {
        "habit_id": habit.id,
        "window_start": start,
        "window_end": end,
        "expected": len(expected),
        "completed": completed,
        "partial": partial,
        "skipped": skipped,
        "missed": missed,
        "adherence_percent": adherence,
        "current_streak": current_streak,
        "longest_streak": longest_streak,
    }
