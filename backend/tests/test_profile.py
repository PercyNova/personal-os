from app.core.config import settings


def test_profile_is_created_on_first_read(client, token_headers):
    response = client.get(f"{settings.API_V1_STR}/profile", headers=token_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["onboarding_step"] == 0
    assert body["timezone"] == "Africa/Johannesburg"


def test_profile_can_be_updated_and_resumed(client, token_headers):
    response = client.patch(
        f"{settings.API_V1_STR}/profile",
        headers=token_headers,
        json={
            "display_name": "Owner",
            "current_identity_statement": "I react more than I choose.",
            "desired_identity_statement": "I choose deliberately and follow through.",
            "onboarding_step": 3,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["onboarding_step"] == 3
    assert body["current_identity_statement"].startswith("I react")


def test_onboarding_completes(client, token_headers):
    response = client.post(
        f"{settings.API_V1_STR}/profile/onboarding/complete", headers=token_headers
    )
    assert response.status_code == 200
    assert response.json()["onboarding_completed_at"] is not None
