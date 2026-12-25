import pytest

from app.core import rate_limit
from app.core.config import Settings


def test_login_is_rate_limited() -> None:
    for _ in range(rate_limit.MAX_FAILURES):
        rate_limit.record_failure("x@example.com")
    with pytest.raises(Exception, match="429"):
        rate_limit.check("x@example.com")
    rate_limit.reset("x@example.com")
    rate_limit.check("x@example.com")


def test_production_rejects_weak_secrets() -> None:
    with pytest.raises(ValueError):
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY="short",
            FIRST_SUPERUSER_PASSWORD="also-short",
        )


def test_render_database_url_is_normalised() -> None:
    url = Settings(DATABASE_URL="postgresql://u:p@h/db").DATABASE_URL
    assert url.startswith("postgresql+psycopg://")
