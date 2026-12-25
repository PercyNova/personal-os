import warnings
from typing import Annotated, Literal, Self

from pydantic import EmailStr, computed_field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_ignore_empty=True,
        extra="ignore",
    )

    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "Personal OS"
    ENVIRONMENT: Literal["development", "test", "production"] = "development"

    SECRET_KEY: str = "changethis"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12

    FRONTEND_HOST: str = "http://localhost:5173"
    # NoDecode keeps a comma-separated env value from being parsed as JSON.
    BACKEND_CORS_ORIGINS: Annotated[list[str], NoDecode] = [
        "http://localhost:5173"
    ]

    DATABASE_URL: str = (
        "postgresql+psycopg://postgres:postgres@localhost:5433/personal_os"
    )

    # No public registration: the first account is provisioned from configuration.
    ALLOW_REGISTRATION: bool = False
    FIRST_SUPERUSER: EmailStr = "owner@personal-os.dev"
    FIRST_SUPERUSER_PASSWORD: str = "changethis"

    # AI is opt-in. "disabled" keeps every AI endpoint unavailable.
    AI_MODE: Literal["disabled", "local", "private_cloud"] = "disabled"
    AI_PROVIDER: str = "openai_compatible"
    AI_BASE_URL: str = "http://localhost:11434/v1"
    AI_API_KEY: str | None = None
    AI_MODEL: str = "llama3.1"
    AI_TIMEOUT_SECONDS: float = 120.0
    # Journal content is never sent to a model unless this is enabled AND the
    # individual entry allows AI processing.
    AI_SEND_JOURNAL: bool = False

    BACKUP_RETENTION_DAYS: int = 14

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("DATABASE_URL")
    @classmethod
    def _use_psycopg(cls, value: str) -> str:
        # Render supplies postgres:// or postgresql:// URLs.
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value[len(prefix) :]
        return value

    @computed_field  # type: ignore[prop-decorator]
    @property
    def ai_enabled(self) -> bool:
        return self.AI_MODE != "disabled"

    def _check_default_secret(self, name: str, value: str | None) -> None:
        if value != "changethis":
            return
        message = (
            f'The value of {name} is "changethis". '
            "Change it before exposing this application outside your machine."
        )
        if self.ENVIRONMENT == "production":
            raise ValueError(message)
        warnings.warn(message, stacklevel=1)

    @model_validator(mode="after")
    def _enforce_non_default_secrets(self) -> Self:
        self._check_default_secret("SECRET_KEY", self.SECRET_KEY)
        self._check_default_secret(
            "FIRST_SUPERUSER_PASSWORD", self.FIRST_SUPERUSER_PASSWORD
        )
        return self

    @model_validator(mode="after")
    def _enforce_production_rules(self) -> Self:
        if self.ENVIRONMENT != "production":
            return self
        if len(self.SECRET_KEY) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        if len(self.FIRST_SUPERUSER_PASSWORD) < 14:
            raise ValueError("FIRST_SUPERUSER_PASSWORD must be at least 14 characters")
        if any(not o.startswith("https://") for o in self.BACKEND_CORS_ORIGINS):
            raise ValueError("BACKEND_CORS_ORIGINS must contain only https:// origins")
        return self


settings = Settings()
