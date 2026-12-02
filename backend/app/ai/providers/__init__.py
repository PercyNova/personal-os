from app.ai.base import AIProvider
from app.ai.providers.openai_compatible import OpenAICompatibleProvider
from app.core.config import Settings


def build_provider(config: Settings, *, mode: str) -> AIProvider | None:
    if mode == "disabled":
        return None
    if config.AI_PROVIDER == "openai_compatible":
        return OpenAICompatibleProvider(
            base_url=config.AI_BASE_URL,
            api_key=config.AI_API_KEY,
            model=config.AI_MODEL,
            timeout=config.AI_TIMEOUT_SECONDS,
        )
    raise ValueError(f"Unknown AI provider: {config.AI_PROVIDER}")
