from datetime import date

from app.core.config import settings


def test_export_contains_personal_records(client, token_headers):
    client.post(
        f"{settings.API_V1_STR}/goals",
        headers=token_headers,
        json={"title": "Export goal", "status": "active"},
    )
    client.post(
        f"{settings.API_V1_STR}/habits",
        headers=token_headers,
        json={"title": "Export habit", "schedule_type": "daily"},
    )
    client.post(
        f"{settings.API_V1_STR}/journal",
        headers=token_headers,
        json={
            "entry_date": str(date.today()),
            "entry_type": "lesson",
            "content": "Exports must contain the journal too.",
        },
    )

    response = client.get(f"{settings.API_V1_STR}/export", headers=token_headers)
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    body = response.json()
    assert body["format_version"] == 1
    assert body["user"]["email"] == settings.FIRST_SUPERUSER
    assert body["journal_entries"]
    assert body["habits"]
    assert body["goals"]
    assert body["audit_events"]
    actions = {event["action"] for event in body["audit_events"]}
    assert "create" in actions

    # The export itself is audited, so the next export records it.
    again = client.get(f"{settings.API_V1_STR}/export", headers=token_headers)
    assert "export" in {
        event["action"] for event in again.json()["audit_events"]
    }
