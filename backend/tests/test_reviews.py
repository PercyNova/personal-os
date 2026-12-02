from datetime import date, timedelta

from app.core.config import settings


def test_review_flags_overdue_goal(client, token_headers):
    client.post(
        f"{settings.API_V1_STR}/goals",
        headers=token_headers,
        json={
            "title": "Overdue commitment for review",
            "status": "active",
            "target_date": str(date.today() - timedelta(days=10)),
        },
    )
    response = client.post(
        f"{settings.API_V1_STR}/reviews",
        headers=token_headers,
        json={
            "period_type": "monthly",
            "period_start": str(date.today() - timedelta(days=30)),
            "period_end": str(date.today()),
        },
    )
    assert response.status_code == 201, response.text
    review = response.json()
    assert "Monthly review" in review["summary"]
    goal_findings = [row for row in review["findings"] if row["area"] == "goals"]
    assert any("Overdue commitment for review" in row["finding"] for row in goal_findings)
    assert all("suggested_action" in row for row in review["findings"])

    listed = client.get(f"{settings.API_V1_STR}/reviews", headers=token_headers)
    assert listed.json()["count"] >= 1


def test_review_is_deterministic_without_ai(client, token_headers):
    client.patch(
        f"{settings.API_V1_STR}/settings",
        headers=token_headers,
        json={"ai_mode": "disabled"},
    )
    response = client.post(
        f"{settings.API_V1_STR}/reviews",
        headers=token_headers,
        json={
            "period_type": "weekly",
            "period_start": str(date.today() - timedelta(days=7)),
            "period_end": str(date.today()),
        },
    )
    assert response.status_code == 201
    assert response.json()["summary"].startswith("Weekly review")
