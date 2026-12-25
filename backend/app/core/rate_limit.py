"""In-memory limit on failed logins (single-process deployment).

Keyed by account, not IP: proxy headers can be spoofed.
"""

import time
from collections import defaultdict

from fastapi import HTTPException

MAX_FAILURES = 10
WINDOW_SECONDS = 15 * 60

_failures: defaultdict[str, list[float]] = defaultdict(list)


def check(key: str) -> None:
    cutoff = time.monotonic() - WINDOW_SECONDS
    _failures[key] = [t for t in _failures[key] if t > cutoff]
    if len(_failures[key]) >= MAX_FAILURES:
        raise HTTPException(
            status_code=429,
            detail="Too many failed attempts. Try again in 15 minutes.",
            headers={"Retry-After": str(WINDOW_SECONDS)},
        )
    if len(_failures) > 1000:
        _failures.clear()


def record_failure(key: str) -> None:
    _failures[key].append(time.monotonic())


def reset(key: str) -> None:
    _failures.pop(key, None)
