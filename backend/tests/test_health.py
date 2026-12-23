from fastapi.testclient import TestClient


def test_health_profile_metrics_and_overview(
    client: TestClient, token_headers: dict[str, str]
):
    profile = client.get("/api/v1/health/profile", headers=token_headers)
    assert profile.status_code == 200
    assert profile.json() == {"height_cm": None, "goal_weight_kg": None}

    updated = client.patch(
        "/api/v1/health/profile",
        headers=token_headers,
        json={"height_cm": 160, "goal_weight_kg": 90},
    )
    assert updated.status_code == 200
    assert updated.json()["height_cm"] == 160
    assert updated.json()["goal_weight_kg"] == 90

    weight = client.post(
        "/api/v1/health/metrics",
        headers=token_headers,
        json={
            "metric_type": "weight_kg",
            "value": 112,
            "recorded_at": "2026-12-23T07:00:00Z",
        },
    )
    assert weight.status_code == 201
    assert weight.json()["unit"] == "kg"

    sleep = client.post(
        "/api/v1/health/metrics",
        headers=token_headers,
        json={
            "metric_type": "sleep_hours",
            "value": 7.5,
            "recorded_at": "2026-12-23T07:00:00Z",
        },
    )
    assert sleep.status_code == 201
    assert sleep.json()["unit"] == "hours"

    overview = client.get("/api/v1/health/overview", headers=token_headers)
    assert overview.status_code == 200
    result = overview.json()
    assert result["latest_weight"]["value"] == 112
    assert result["latest_sleep"]["value"] == 7.5
    assert result["average_sleep_7d"] == 7.5
    assert len(result["weight_history"]) == 1
