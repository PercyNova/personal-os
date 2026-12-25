import hmac
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

from app.core.config import settings

password_hash = PasswordHash((Argon2Hasher(),))

ALGORITHM = "HS256"


def password_fingerprint(password_hash_value: str) -> str:
    """Ties a token to the current password, so changing it signs out every device."""
    return hmac.new(
        settings.SECRET_KEY.encode(), password_hash_value.encode(), "sha256"
    ).hexdigest()[:32]


def create_access_token(
    subject: str | Any, expires_delta: timedelta, password_hash: str
) -> str:
    payload = {
        "exp": datetime.now(UTC) + expires_delta,
        "sub": str(subject),
        "pv": password_fingerprint(password_hash),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=ALGORITHM)


def verify_password(
    plain_password: str, hashed_password: str
) -> tuple[bool, str | None]:
    return password_hash.verify_and_update(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return password_hash.hash(password)
