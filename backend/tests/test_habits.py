from datetime import date, timedelta

from app.core.config import settings


def _habit(client, token_headers, **overrides):
    payload = {
        "title": "Morning walk",
        "schedule_type": "daily",
        "target_frequency": 1,
        "period": "day",
        "start_date": str(date.today() - timedelta(days=6)),
    }
    payload.update(overrides)
    response = client.post(
        f"{settings.API_V1_STR}/habits", headers=token_headers, json=payload
    )
    assert response.status_code == 201, response.text
    return response.json()


def _log(client, token_headers, habit_id, day, status="completed", **extra):
    response = client.put(
        f"{settings.API_V1_STR}/habits/{habit_id}/logs",
        headers=token_headers,
        json={"log_date": str(day), "status": status, **extra},
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_consistency_treats_skips_as_neutral(client, token_headers):
    habit = _habit(client, token_headers)
    today = date.today()
    for offset in range(4):
        _log(client, token_headers, habit["id"], today - timedelta(days=offset))
    _log(
        client,
        token_headers,
        habit["id"],
        today - timedelta(days=4),
        status="skipped",
        skip_reason="Travelling",
    )

    stats = client.get(
        f"{settings.API_V1_STR}/habits/{habit['id']}/stats", headers=token_headers
    ).json()

    assert stats["expected"] == 7
    assert stats["completed"] == 4
    assert stats["skipped"] == 1
    assert stats["missed"] == 2
    # 4 completed out of 6 non-skipped occurrences.
    assert stats["adherence_percent"] == 66.7
    assert stats["current_streak"] == 4


def test_a_skip_does_not_break_a_streak(client, token_headers):
    habit = _habit(client, token_headers, title="Read before bed")
    today = date.today()
    _log(client, token_headers, habit["id"], today - timedelta(days=2))
    _log(
        client,
        token_headers,
        habit["id"],
        today - timedelta(days=1),
        status="skipped",
        skip_reason="Late shift",
    )
    _log(client, token_headers, habit["id"], today)

    stats = client.get(
        f"{settings.API_V1_STR}/habits/{habit['id']}/stats", headers=token_headers
    ).json()
    assert stats["current_streak"] == 2
    assert stats["longest_streak"] == 2


def test_logging_the_same_day_updates_instead_of_duplicating(client, token_headers):
    habit = _habit(client, token_headers, title="Meditate")
    today = date.today()
    _log(client, token_headers, habit["id"], today, status="partial", value=5)
    updated = _log(client, token_headers, habit["id"], today, status="completed")
    assert updated["status"] == "completed"

    logs = client.get(
        f"{settings.API_V1_STR}/habits/{habit['id']}/logs", headers=token_headers
    ).json()
    assert logs["count"] == 1


def test_future_logging_is_rejected(client, token_headers):
    habit = _habit(client, token_headers, title="Plan tomorrow")
    response = client.put(
        f"{settings.API_V1_STR}/habits/{habit['id']}/logs",
        headers=token_headers,
        json={
            "log_date": str(date.today() + timedelta(days=1)),
            "status": "completed",
        },
    )
    assert response.status_code == 400


def test_skipping_requires_a_reason(client, token_headers):
    habit = _habit(client, token_headers, title="Stretch")
    response = client.put(
        f"{settings.API_V1_STR}/habits/{habit['id']}/logs",
        headers=token_headers,
        json={"log_date": str(date.today()), "status": "skipped"},
    )
    assert response.status_code == 422


def test_custom_schedule_needs_weekdays(client, token_headers):
    response = client.post(
        f"{settings.API_V1_STR}/habits",
        headers=token_headers,
        json={"title": "Gym", "schedule_type": "custom"},
    )
    assert response.status_code == 422


def test_custom_schedule_only_expects_selected_days(client, token_headers):
    today = date.today()
    habit = _habit(
        client,
        token_headers,
        title="Long run",
        schedule_type="custom",
        days_of_week=[0, 3],
        start_date=str(today - timedelta(days=13)),
    )
    stats = client.get(
        f"{settings.API_V1_STR}/habits/{habit['id']}/stats", headers=token_headers
    ).json()
    # 14 days spanning two Mondays and two Thursdays.
    assert stats["expected"] == 4


def test_today_endpoint_lists_due_habits(client, token_headers):
    habit = _habit(client, token_headers, title="Review the day")
    response = client.get(f"{settings.API_V1_STR}/habits/today", headers=token_headers)
    assert response.status_code == 200
    assert any(row["id"] == habit["id"] for row in response.json())
