import os

os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@localhost:5433/personal_os_test",
)
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault(
    "SECRET_KEY", "test-secret-key-that-is-long-enough-for-hs256-signing"
)

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlmodel import Session, SQLModel  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.db import engine, init_db  # noqa: E402
from app.main import app  # noqa: E402

if not settings.DATABASE_URL.endswith("_test"):
    raise RuntimeError(
        "Refusing to run the test suite against a non-test database: "
        f"{settings.DATABASE_URL}"
    )


@pytest.fixture(scope="session", autouse=True)
def prepared_database():
    SQLModel.metadata.drop_all(engine)
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
    command.upgrade(Config("alembic.ini"), "head")
    with Session(engine) as session:
        init_db(session)
    yield
    SQLModel.metadata.drop_all(engine)
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))


@pytest.fixture(scope="session")
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def session() -> Session:
    with Session(engine) as db_session:
        yield db_session


@pytest.fixture(scope="session")
def token_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={
            "username": settings.FIRST_SUPERUSER,
            "password": settings.FIRST_SUPERUSER_PASSWORD,
        },
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def dimension_id(client: TestClient, token_headers: dict) -> str:
    response = client.get(f"{settings.API_V1_STR}/dimensions", headers=token_headers)
    return response.json()[0]["id"]
