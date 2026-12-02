from fastapi import APIRouter

from app.api.deps import CurrentUser, SessionDep, commit
from app.schemas.settings import SettingsPublic, SettingsUpdate
from app.services import audit
from app.services import settings as settings_service

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=SettingsPublic)
def read_settings(
    session: SessionDep, current_user: CurrentUser
) -> SettingsPublic:
    return SettingsPublic.model_validate(
        settings_service.get_or_create(session, current_user)
    )


@router.patch("", response_model=SettingsPublic)
def update_settings(
    *, session: SessionDep, current_user: CurrentUser, payload: SettingsUpdate
) -> SettingsPublic:
    row = settings_service.get_or_create(session, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(row, key, value)
    audit.record(
        session=session,
        user=current_user,
        entity_type="user_settings",
        entity_id=row.id,
        action="update",
        payload={"fields": sorted(data)},
    )
    commit(session, row)
    return SettingsPublic.model_validate(row)
