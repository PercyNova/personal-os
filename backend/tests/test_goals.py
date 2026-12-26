from datetime import date, timedelta

from app.core.config import settings


def _create_goal(client, token_headers, **overrides):
    payload = {
        "title": "Train four times per week",
        "goal_type": "behavioural",
        "status": "active",
        "priority": 2,
        "measurement_method": "Sessions logged per week",
        "baseline_value": 1,
        "target_value": 4,
    }
    payload.update(overrides)
    response = client.post(
        f"{settings.API_V1_STR}/goals", headers=token_headers, json=payload
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_goal_and_milestone_lifecycle(client, token_headers):
    goal = _create_goal(client, token_headers)
    assert goal["status"] == "active"

    milestone = client.post(
        f"{settings.API_V1_STR}/goals/{goal['id']}/milestones",
        headers=token_headers,
        json={"title": "Complete four consecutive weeks", "position": 1},
    )
    assert milestone.status_code == 201, milestone.text

    detail = client.get(
        f"{settings.API_V1_STR}/goals/{goal['id']}", headers=token_headers
    )
    assert len(detail.json()["milestones"]) == 1

    completed = client.patch(
        f"{settings.API_V1_STR}/milestones/{milestone.json()['id']}",
        headers=token_headers,
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    assert completed.json()["completed_at"] is not None

    # A goal with a numeric target can only be completed once it is reached.
    progress = client.patch(
        f"{settings.API_V1_STR}/goals/{goal['id']}",
        headers=token_headers,
        json={"current_value": 4},
    )
    assert progress.status_code == 200, progress.text

    done = client.post(
        f"{settings.API_V1_STR}/goals/{goal['id']}/complete",
        headers=token_headers,
        json={"evidence": "Training log shows 16 sessions in four weeks."},
    )
    assert done.status_code == 200
    assert done.json()["status"] == "completed"
    assert done.json()["completion_evidence"].startswith("Training log")


def test_goal_requires_evidence_to_complete(client, token_headers):
    goal = _create_goal(client, token_headers, title="Read twelve books")
    response = client.post(
        f"{settings.API_V1_STR}/goals/{goal['id']}/complete",
        headers=token_headers,
        json={"evidence": ""},
    )
    assert response.status_code == 422


def test_goal_rejects_inverted_dates(client, token_headers):
    response = client.post(
        f"{settings.API_V1_STR}/goals",
        headers=token_headers,
        json={
            "title": "Impossible schedule",
            "start_date": str(date.today()),
            "target_date": str(date.today() - timedelta(days=1)),
        },
    )
    assert response.status_code == 422


def test_overdue_goal_keeps_its_status(client, token_headers):
    goal = _create_goal(
        client,
        token_headers,
        title="Old commitment",
        target_date=str(date.today() - timedelta(days=5)),
    )
    listed = client.get(
        f"{settings.API_V1_STR}/goals?status=active", headers=token_headers
    )
    row = next(item for item in listed.json()["data"] if item["id"] == goal["id"])
    assert row["status"] == "active"
    assert row["target_date"] == str(date.today() - timedelta(days=5))
