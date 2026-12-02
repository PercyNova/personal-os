import uuid

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import IdentityAttribute, PersonalValue
from app.models.enums import AttributeSource, RecordStatus, VerificationStatus
from app.schemas.common import Message, Page
from app.schemas.identity import (
    IdentityAttributeCreate,
    IdentityAttributePublic,
    IdentityAttributeUpdate,
    PersonalValueCreate,
    PersonalValuePublic,
    PersonalValueUpdate,
)
from app.services import audit

router = APIRouter(prefix="/identity", tags=["identity"])


@router.get("/attributes", response_model=Page[IdentityAttributePublic])
def list_attributes(
    session: SessionDep,
    current_user: CurrentUser,
    category: str | None = None,
    status: RecordStatus = RecordStatus.ACTIVE,
) -> Page[IdentityAttributePublic]:
    statement = select(IdentityAttribute).where(
        IdentityAttribute.user_id == current_user.id
    )
    if category:
        statement = statement.where(IdentityAttribute.category == category)
    if status:
        statement = statement.where(IdentityAttribute.status == status)
    rows = session.exec(statement.order_by(IdentityAttribute.created_at.desc())).all()
    return Page(
        data=[IdentityAttributePublic.model_validate(row) for row in rows],
        count=len(rows),
    )


@router.post("/attributes", response_model=IdentityAttributePublic, status_code=201)
def create_attribute(
    *, session: SessionDep, current_user: CurrentUser, payload: IdentityAttributeCreate
) -> IdentityAttributePublic:
    row = IdentityAttribute(
        user_id=current_user.id,
        source=AttributeSource.USER,
        verification_status=VerificationStatus.CONFIRMED,
        status=RecordStatus.ACTIVE,
        **payload.model_dump(),
    )
    audit.record(
        session=session,
        user=current_user,
        entity_type="identity_attribute",
        entity_id=row.id,
        action="create",
    )
    commit(session, row)
    return IdentityAttributePublic.model_validate(row)


@router.patch("/attributes/{attribute_id}", response_model=IdentityAttributePublic)
def update_attribute(
    attribute_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: IdentityAttributeUpdate,
) -> IdentityAttributePublic:
    row = owned(session, IdentityAttribute, attribute_id, current_user)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, key, value)
    audit.record(
        session=session,
        user=current_user,
        entity_type="identity_attribute",
        entity_id=row.id,
        action="update",
    )
    commit(session, row)
    return IdentityAttributePublic.model_validate(row)


@router.post(
    "/attributes/{attribute_id}/verify", response_model=IdentityAttributePublic
)
def verify_attribute(
    attribute_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    decision: VerificationStatus = Query(...),
) -> IdentityAttributePublic:
    row = owned(session, IdentityAttribute, attribute_id, current_user)
    if decision == VerificationStatus.UNVERIFIED:
        raise HTTPException(status_code=400, detail="Choose confirmed or rejected")
    row.verification_status = decision
    audit.record(
        session=session,
        user=current_user,
        entity_type="identity_attribute",
        entity_id=row.id,
        action=f"verify_{decision}",
    )
    commit(session, row)
    return IdentityAttributePublic.model_validate(row)


@router.delete("/attributes/{attribute_id}", response_model=Message)
def archive_attribute(
    attribute_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = owned(session, IdentityAttribute, attribute_id, current_user)
    row.status = RecordStatus.ARCHIVED
    audit.record(
        session=session,
        user=current_user,
        entity_type="identity_attribute",
        entity_id=row.id,
        action="archive",
    )
    commit(session, row)
    return Message(message="Attribute archived")


@router.get("/values", response_model=Page[PersonalValuePublic])
def list_values(
    session: SessionDep, current_user: CurrentUser
) -> Page[PersonalValuePublic]:
    rows = session.exec(
        select(PersonalValue)
        .where(PersonalValue.user_id == current_user.id)
        .order_by(PersonalValue.priority)
    ).all()
    return Page(
        data=[PersonalValuePublic.model_validate(row) for row in rows],
        count=len(rows),
    )


@router.post("/values", response_model=PersonalValuePublic, status_code=201)
def create_value(
    *, session: SessionDep, current_user: CurrentUser, payload: PersonalValueCreate
) -> PersonalValuePublic:
    row = PersonalValue(user_id=current_user.id, **payload.model_dump())
    audit.record(
        session=session,
        user=current_user,
        entity_type="personal_value",
        entity_id=row.id,
        action="create",
    )
    commit(session, row)
    return PersonalValuePublic.model_validate(row)


@router.patch("/values/{value_id}", response_model=PersonalValuePublic)
def update_value(
    value_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: PersonalValueUpdate,
) -> PersonalValuePublic:
    row = owned(session, PersonalValue, value_id, current_user)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, key, value)
    commit(session, row)
    return PersonalValuePublic.model_validate(row)


@router.delete("/values/{value_id}", response_model=Message)
def delete_value(
    value_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = owned(session, PersonalValue, value_id, current_user)
    session.delete(row)
    session.commit()
    return Message(message="Value deleted")
