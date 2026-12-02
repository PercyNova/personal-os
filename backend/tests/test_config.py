import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_cors_origins_accept_a_comma_separated_env_value(monkeypatch):
    monkeypatch.setenv("BACKEND_CORS_ORIGINS", "https://a.example, https://b.example")
    settings = Settings()
    assert settings.BACKEND_CORS_ORIGINS == ["https://a.example", "https://b.example"]


def test_production_refuses_default_secrets():
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY="changethis",
            FIRST_SUPERUSER_PASSWORD="strong-password-123",
        )
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY="a-real-signing-key-that-is-long-enough",
            FIRST_SUPERUSER_PASSWORD="changethis",
        )


def test_ai_is_disabled_by_default():
    settings = Settings()
    assert settings.AI_MODE == "disabled"
    assert settings.ai_enabled is False
    assert settings.AI_SEND_JOURNAL is False
