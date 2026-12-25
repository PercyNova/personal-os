import hmac
import uuid
from typing import Annotated, Any, TypeVar

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt.exceptions import InvalidTokenError
from pydantic import ValidationError
from sqlmodel import Session

from app.core import security
from app.core.config import settings
from app.core.db import get_session
from app.models import User
from app.schemas.user import TokenPayload

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token"
)

SessionDep = Annotated[Session, Depends(get_session)]
TokenDep = Annotated[str, Depends(reusable_oauth2)]


def get_current_user(session: SessionDep, token: TokenDep) -> User:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[security.ALGORITHM])
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Could not validate credentials",
        )
    user = session.get(User, token_data.sub)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not hmac.compare_digest(
        str(payload.get("pv", "")),
        security.password_fingerprint(user.hashed_password),
    ):
        raise HTTPException(status_code=401, detail="Session expired")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]

ModelT = TypeVar("ModelT")


def owned(
    session: Session, model: type[ModelT], object_id: uuid.UUID, user: User
) -> ModelT:
    row = session.get(model, object_id)
    if row is None or getattr(row, "user_id", None) != user.id:
        raise HTTPException(status_code=404, detail="Not found")
    return row


def require(row: Any, user: User) -> Any:
    """Ownership check for child records reached through a parent."""
    if row is None or getattr(row, "user_id", None) != user.id:
        raise HTTPException(status_code=404, detail="Not found")
    return row


def commit(session: Session, *rows: Any) -> None:
    for row in rows:
        session.add(row)
    session.commit()
    for row in rows:
        session.refresh(row)
