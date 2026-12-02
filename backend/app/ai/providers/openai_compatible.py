import httpx

from app.ai.base import AIUnavailableError


class OpenAICompatibleProvider:
    """Works with any server exposing the OpenAI chat-completions contract
    (Ollama, llama.cpp, LM Studio, vLLM, hosted gateways)."""

    name = "openai_compatible"

    def __init__(
        self, *, base_url: str, api_key: str | None, model: str, timeout: float
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout

    def complete(self, *, system: str, prompt: str) -> str:
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload = {
            "model": self.model,
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
        }
        try:
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(
                    f"{self.base_url}/chat/completions", json=payload, headers=headers
                )
                response.raise_for_status()
        except httpx.HTTPError as exc:  # network, timeout, 4xx/5xx
            raise AIUnavailableError(str(exc)) from exc
        body = response.json()
        try:
            return body["choices"][0]["message"]["content"]
        except (KeyError, IndexError) as exc:
            raise AIUnavailableError("Provider returned an unexpected payload") from exc
