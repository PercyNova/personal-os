from datetime import date

from fastapi import APIRouter
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit
from app.models import PersonalProfile
from app.schemas.identity import ProfilePublic, ProfileUpdate
from app.services import audit

router = APIRouter(prefix="/profile", tags=["profile"])

ONBOARDING_STEPS = 8


def get_or_create_profile(session: SessionDep, user) -> PersonalProfile:
    profile = session.exec(
        select(PersonalProfile).where(PersonalProfile.user_id == user.id)
    ).first()
    if profile:
        return profile
    profile = PersonalProfile(user_id=user.id, display_name=user.full_name)
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return profile


@router.get("", response_model=ProfilePublic)
def read_profile(session: SessionDep, current_user: CurrentUser) -> ProfilePublic:
    return ProfilePublic.model_validate(get_or_create_profile(session, current_user))


@router.patch("", response_model=ProfilePublic)
def update_profile(
    *, session: SessionDep, current_user: CurrentUser, payload: ProfileUpdate
) -> ProfilePublic:
    profile = get_or_create_profile(session, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(profile, key, value)
    audit.record(
        session=session,
        user=current_user,
        entity_type="personal_profile",
        entity_id=profile.id,
        action="update",
        payload={"fields": sorted(data)},
    )
    commit(session, profile)
    return ProfilePublic.model_validate(profile)


@router.post("/onboarding/complete", response_model=ProfilePublic)
def complete_onboarding(
    session: SessionDep, current_user: CurrentUser
) -> ProfilePublic:
    profile = get_or_create_profile(session, current_user)
    profile.onboarding_step = ONBOARDING_STEPS
    profile.onboarding_completed_at = date.today()
    audit.record(
        session=session,
        user=current_user,
        entity_type="personal_profile",
        entity_id=profile.id,
        action="onboarding_completed",
    )
    commit(session, profile)
    return ProfilePublic.model_validate(profile)
