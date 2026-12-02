import uuid

from fastapi import APIRouter
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import Resource, ResourceNote
from app.schemas.common import Message, Page
from app.schemas.knowledge import (
    ResourceCreate,
    ResourceNoteCreate,
    ResourceNotePublic,
    ResourcePublic,
    ResourceUpdate,
)
from app.services import audit

router = APIRouter(prefix="/resources", tags=["knowledge"])


@router.get("", response_model=Page[ResourcePublic])
def list_resources(
    session: SessionDep, current_user: CurrentUser
) -> Page[ResourcePublic]:
    rows = session.exec(
        select(Resource)
        .where(Resource.user_id == current_user.id)
        .order_by(Resource.created_at.desc())
    ).all()
    return Page(
        data=[ResourcePublic.model_validate(row) for row in rows], count=len(rows)
    )


@router.post("", response_model=ResourcePublic, status_code=201)
def create_resource(
    *, session: SessionDep, current_user: CurrentUser, payload: ResourceCreate
) -> ResourcePublic:
    row = Resource(user_id=current_user.id, **payload.model_dump())
    audit.record(
        session=session,
        user=current_user,
        entity_type="resource",
        entity_id=row.id,
        action="create",
    )
    commit(session, row)
    return ResourcePublic.model_validate(row)


@router.patch("/{resource_id}", response_model=ResourcePublic)
def update_resource(
    resource_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: ResourceUpdate,
) -> ResourcePublic:
    row = owned(session, Resource, resource_id, current_user)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, key, value)
    commit(session, row)
    return ResourcePublic.model_validate(row)


@router.delete("/{resource_id}", response_model=Message)
def delete_resource(
    resource_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = owned(session, Resource, resource_id, current_user)
    session.delete(row)
    session.commit()
    return Message(message="Resource deleted")


@router.get("/{resource_id}/notes", response_model=Page[ResourceNotePublic])
def list_notes(
    resource_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> Page[ResourceNotePublic]:
    resource = owned(session, Resource, resource_id, current_user)
    rows = session.exec(
        select(ResourceNote)
        .where(ResourceNote.resource_id == resource.id)
        .order_by(ResourceNote.created_at.desc())
    ).all()
    return Page(
        data=[ResourceNotePublic.model_validate(row) for row in rows],
        count=len(rows),
    )


@router.post("/{resource_id}/notes", response_model=ResourceNotePublic, status_code=201)
def create_note(
    resource_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: ResourceNoteCreate,
) -> ResourceNotePublic:
    resource = owned(session, Resource, resource_id, current_user)
    row = ResourceNote(resource_id=resource.id, **payload.model_dump())
    commit(session, row)
    return ResourceNotePublic.model_validate(row)
