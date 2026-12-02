from datetime import date, timedelta

from app.core.config import settings


def _seed_goal_and_habit(client, token_headers):
    client.post(
        f"{settings.API_V1_STR}/goals",
        headers=token_headers,
        json={"title": "Analytics goal", "status": "active", "priority": 2},
    )
    client.post(
        f"{settings.API_V1_STR}/habits",
        headers=token_headers,
        json={
            "title": "Analytics habit",
            "schedule_type": "daily",
            "start_date": str(date.today() - timedelta(days=3)),
        },
    )


def test_dashboard_reports_every_dimension(client, token_headers):
    _seed_goal_and_habit(client, token_headers)
    response = client.get(
        f"{settings.API_V1_STR}/analytics/dashboard", headers=token_headers
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert len(body["dimensions"]) == 8
    assert body["active_goals"] >= 1
    assert isinstance(body["consistency_7d"], float)
    assert body["as_of"] == str(date.today())


def test_progress_report_covers_requested_window(client, token_headers):
    _seed_goal_and_habit(client, token_headers)
    end = date.today()
    start = end - timedelta(days=20)
    response = client.get(
        f"{settings.API_V1_STR}/analytics/progress",
        headers=token_headers,
        params={"start": str(start), "end": str(end)},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["period_start"] == str(start)
    assert body["period_end"] == str(end)
    assert len(body["habit_trend"]) == 3
    assert body["goals_active"] >= 1
