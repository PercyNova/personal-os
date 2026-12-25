from datetime import timedelta

from app.core import security
from app.core.config import settings
from app.schemas.user import UserCreate
from app.services import users as user_service


def test_one_account_cannot_read_another_accounts_goal(
    client, token_headers, session
):
    goal = client.post(
        f"{settings.API_V1_STR}/goals",
        headers=token_headers,
        json={"title": "Private goal", "status": "active"},
    ).json()

    intruder = user_service.create_user(
        session=session,
        user_create=UserCreate(
            email="intruder@example.org",
            password="another-password-123",
            full_name="Intruder",
        ),
    )
    token = security.create_access_token(
        intruder.id,
        expires_delta=timedelta(minutes=5),
        password_hash=intruder.hashed_password,
    )
    headers = {"Authorization": f"Bearer {token}"}

    assert (
        client.get(f"{settings.API_V1_STR}/goals/{goal['id']}", headers=headers).status_code
        == 404
    )
    assert client.get(f"{settings.API_V1_STR}/goals", headers=headers).json()["count"] == 0


def test_habits_are_scoped_to_the_owner(client, token_headers, session):
    habit = client.post(
        f"{settings.API_V1_STR}/habits",
        headers=token_headers,
        json={"title": "Private habit", "schedule_type": "daily"},
    ).json()

    other = user_service.create_user(
        session=session,
        user_create=UserCreate(
            email="second@example.org",
            password="another-password-456",
            full_name="Second",
        ),
    )
    token = security.create_access_token(
        other.id,
        expires_delta=timedelta(minutes=5),
        password_hash=other.hashed_password,
    )
    response = client.get(
        f"{settings.API_V1_STR}/habits/{habit['id']}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 404
