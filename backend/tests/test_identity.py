from app.core.config import settings


def test_attribute_lifecycle(client, token_headers):
    created = client.post(
        f"{settings.API_V1_STR}/identity/attributes",
        headers=token_headers,
        json={
            "category": "strength",
            "statement": "I finish difficult technical work once I start.",
            "evidence": "Two migrations shipped in November.",
            "confidence": 0.8,
        },
    )
    assert created.status_code == 201, created.text
    attribute = created.json()
    assert attribute["source"] == "user"
    assert attribute["verification_status"] == "confirmed"

    listed = client.get(
        f"{settings.API_V1_STR}/identity/attributes", headers=token_headers
    )
    assert any(row["id"] == attribute["id"] for row in listed.json()["data"])

    updated = client.patch(
        f"{settings.API_V1_STR}/identity/attributes/{attribute['id']}",
        headers=token_headers,
        json={"statement": "I finish difficult technical work once the scope is clear."},
    )
    assert updated.status_code == 200
    assert "scope is clear" in updated.json()["statement"]

    archived = client.delete(
        f"{settings.API_V1_STR}/identity/attributes/{attribute['id']}",
        headers=token_headers,
    )
    assert archived.status_code == 200

    listed = client.get(
        f"{settings.API_V1_STR}/identity/attributes", headers=token_headers
    )
    assert all(row["id"] != attribute["id"] for row in listed.json()["data"])


def test_values_are_ordered_by_priority(client, token_headers):
    client.post(
        f"{settings.API_V1_STR}/identity/values",
        headers=token_headers,
        json={"name": "Honesty", "priority": 1},
    )
    client.post(
        f"{settings.API_V1_STR}/identity/values",
        headers=token_headers,
        json={"name": "Comfort", "priority": 5},
    )
    response = client.get(
        f"{settings.API_V1_STR}/identity/values", headers=token_headers
    )
    priorities = [row["priority"] for row in response.json()["data"]]
    assert priorities == sorted(priorities)
