from typing import Protocol


class AIUnavailableError(RuntimeError):
    """Raised when the configured provider cannot answer."""


class AIProvider(Protocol):
    name: str
    model: str

    def complete(self, *, system: str, prompt: str) -> str: ...
