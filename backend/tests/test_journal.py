from datetime import date

from app.core.config import settings


def test_journal_entry_lifecycle(client, token_headers, dimension_id):
    created = client.post(
        f"{settings.API_V1_STR}/journal",
        headers=token_headers,
        json={
            "entry_date": str(date.today()),
            "entry_type": "daily_reflection",
            "title": "First honest entry",
            "content": "I planned four commitments and completed two.",
            "mood": 3,
            "ai_processing_allowed": False,
            "dimension_ids": [dimension_id],
        },
    )
    assert created.status_code == 201, created.text
    entry = created.json()
    assert entry["dimension_ids"] == [dimension_id]
    assert entry["ai_processing_allowed"] is False

    updated = client.patch(
        f"{settings.API_V1_STR}/journal/{entry['id']}",
        headers=token_headers,
        json={"content": "Revised: two of four completed, one rescheduled."},
    )
    assert updated.status_code == 200
    assert "Revised" in updated.json()["content"]

    filtered = client.get(
        f"{settings.API_V1_STR}/journal?entry_type=daily_reflection",
        headers=token_headers,
    )
    assert any(row["id"] == entry["id"] for row in filtered.json()["data"])

    deleted = client.delete(
        f"{settings.API_V1_STR}/journal/{entry['id']}", headers=token_headers
    )
    assert deleted.status_code == 200
    assert (
        client.get(
            f"{settings.API_V1_STR}/journal/{entry['id']}", headers=token_headers
        ).status_code
        == 404
    )


def test_journal_rejects_empty_content(client, token_headers):
    response = client.post(
        f"{settings.API_V1_STR}/journal",
        headers=token_headers,
        json={"entry_date": str(date.today()), "content": ""},
    )
    assert response.status_code == 422
