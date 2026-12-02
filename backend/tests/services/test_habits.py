from datetime import date, timedelta

from app.models import Habit, HabitLog
from app.services.habits import compute_stats, expected_dates


def _habit(**overrides) -> Habit:
    values = {
        "user_id": "00000000-0000-0000-0000-000000000001",
        "title": "Test habit",
        "schedule_type": "daily",
        "target_frequency": 1,
        "period": "day",
    }
    values.update(overrides)
    return Habit(**values)


def _log(habit: Habit, day: date, status: str) -> HabitLog:
    return HabitLog(
        habit_id=habit.id,
        user_id=habit.user_id,
        log_date=day,
        status=status,
    )


def test_expected_dates_clip_to_lifetime():
    start = date(2026, 1, 1)
    habit = _habit(start_date=start + timedelta(days=2), end_date=start + timedelta(days=4))
    assert expected_dates(habit, start, start + timedelta(days=9)) == [
        start + timedelta(days=2),
        start + timedelta(days=3),
        start + timedelta(days=4),
    ]


def test_partial_completion_earns_half_credit():
    start = date(2026, 3, 2)
    habit = _habit(start_date=start)
    logs = [_log(habit, start, "partial"), _log(habit, start + timedelta(days=1), "completed")]
    stats = compute_stats(habit, logs, start, start + timedelta(days=3))
    assert stats["expected"] == 4
    assert stats["completed"] == 1
    assert stats["partial"] == 1
    assert stats["adherence_percent"] == 37.5


def test_all_skipped_window_has_zero_adherence_without_dividing_by_zero():
    start = date(2026, 3, 2)
    habit = _habit(start_date=start)
    logs = [_log(habit, start + timedelta(days=day), "skipped") for day in range(2)]
    stats = compute_stats(habit, logs, start, start + timedelta(days=1))
    assert stats["expected"] == 2
    assert stats["skipped"] == 2
    assert stats["adherence_percent"] == 0.0


def test_weekly_schedule_expects_one_occurrence_per_week():
    start = date(2026, 3, 2)
    habit = _habit(start_date=start, schedule_type="weekly", period="week")
    assert len(expected_dates(habit, start, start + timedelta(days=20))) == 3
