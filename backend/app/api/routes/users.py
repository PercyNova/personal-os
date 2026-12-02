from fastapi import APIRouter, HTTPException

from app.api.deps import CurrentUser, SessionDep, commit
from app.core import security
from app.schemas.common import Message
from app.schemas.user import UpdatePassword, UserPublic, UserUpdateMe
from app.services import audit
from app.services import users as user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserPublic)
def read_user_me(current_user: CurrentUser) -> UserPublic:
    return UserPublic.model_validate(current_user)


@router.patch("/me", response_model=UserPublic)
def update_user_me(
    *, session: SessionDep, current_user: CurrentUser, payload: UserUpdateMe
) -> UserPublic:
    if payload.email and payload.email != current_user.email:
        existing = user_service.get_user_by_email(session=session, email=payload.email)
        if existing:
            raise HTTPException(status_code=409, detail="Email already registered")
    if payload.full_name is not None:
        current_user.full_name = payload.full_name
    if payload.email is not None:
        current_user.email = payload.email
    audit.record(
        session=session, user=current_user, entity_type="user", action="update_profile"
    )
    commit(session, current_user)
    return UserPublic.model_validate(current_user)


@router.put("/me/password", response_model=Message)
def update_password(
    *, session: SessionDep, current_user: CurrentUser, payload: UpdatePassword
) -> Message:
    verified, _ = security.verify_password(
        payload.current_password, current_user.hashed_password
    )
    if not verified:
        raise HTTPException(status_code=400, detail="Incorrect password")
    current_user.hashed_password = security.get_password_hash(payload.new_password)
    audit.record(
        session=session, user=current_user, entity_type="user", action="change_password"
    )
    commit(session, current_user)
    return Message(message="Password updated")
