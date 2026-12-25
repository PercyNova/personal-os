from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import CurrentUser, SessionDep
from app.core import rate_limit, security
from app.core.config import settings
from app.schemas.common import Message
from app.schemas.user import Token, UserPublic
from app.services import users as user_service

router = APIRouter(tags=["auth"])


@router.post("/login/access-token")
def login_access_token(
    session: SessionDep,
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
) -> Token:
    key = form_data.username.strip().lower()
    rate_limit.check(key)
    user = user_service.authenticate(
        session=session, email=form_data.username, password=form_data.password
    )
    if not user:
        rate_limit.record_failure(key)
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    rate_limit.reset(key)
    expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return Token(
        access_token=security.create_access_token(
            user.id, expires_delta=expires, password_hash=user.hashed_password
        )
    )


@router.post("/login/test-token", response_model=UserPublic)
def test_token(current_user: CurrentUser) -> UserPublic:
    return UserPublic.model_validate(current_user)


@router.get("/login/session", response_model=Message)
def session_info(current_user: CurrentUser) -> Message:
    return Message(message=f"Authenticated as {current_user.email}")
