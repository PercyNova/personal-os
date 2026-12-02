from app.core.config import settings


def test_login_success(client, token_headers):
    response = client.get(f"{settings.API_V1_STR}/users/me", headers=token_headers)
    assert response.status_code == 200
    assert response.json()["email"] == settings.FIRST_SUPERUSER


def test_login_wrong_password(client):
    response = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": settings.FIRST_SUPERUSER, "password": "wrong-password"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Incorrect email or password"


def test_protected_route_requires_token(client):
    response = client.get(f"{settings.API_V1_STR}/goals")
    assert response.status_code == 401


def test_health_check(client):
    response = client.get(f"{settings.API_V1_STR}/utils/health-check")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_every_operation_except_login_and_health_requires_auth(client):
    spec = client.get(f"{settings.API_V1_STR}/openapi.json").json()
    public = {
        f"{settings.API_V1_STR}/login/access-token",
        f"{settings.API_V1_STR}/utils/health-check",
        "/health",  # liveness probe, returns no data
    }
    unprotected = [
        f"{method.upper()} {path}"
        for path, operations in spec["paths"].items()
        for method, operation in operations.items()
        if path not in public and not operation.get("security")
    ]
    assert unprotected == []
