import uuid
from datetime import date

from fastapi import APIRouter
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, owned
from app.models import JournalEntry, JournalEntryDimension
from app.models.enums import EntryType
from app.schemas.common import Message, Page
from app.schemas.journal import (
    JournalEntryCreate,
    JournalEntryPublic,
    JournalEntryUpdate,
)
from app.services import audit

router = APIRouter(prefix="/journal", tags=["journal"])


def _dimension_ids(session: SessionDep, entry_id: uuid.UUID) -> list[uuid.UUID]:
    rows = session.exec(
        select(JournalEntryDimension).where(
            JournalEntryDimension.entry_id == entry_id
        )
    ).all()
    return [row.dimension_id for row in rows]


def _public(session: SessionDep, entry: JournalEntry) -> JournalEntryPublic:
    item = JournalEntryPublic.model_validate(entry)
    item.dimension_ids = _dimension_ids(session, entry.id)
    return item


def _sync_dimensions(
    session: SessionDep, entry: JournalEntry, dimension_ids: list[uuid.UUID]
) -> None:
    existing = session.exec(
        select(JournalEntryDimension).where(
            JournalEntryDimension.entry_id == entry.id
        )
    ).all()
    for row in existing:
        if row.dimension_id not in dimension_ids:
            session.delete(row)
    kept = {row.dimension_id for row in existing}
    for dimension_id in dimension_ids:
        if dimension_id not in kept:
            session.add(
                JournalEntryDimension(entry_id=entry.id, dimension_id=dimension_id)
            )


@router.get("", response_model=Page[JournalEntryPublic])
def list_entries(
    session: SessionDep,
    current_user: CurrentUser,
    entry_type: EntryType | None = None,
    start: date | None = None,
    end: date | None = None,
    limit: int = 100,
) -> Page[JournalEntryPublic]:
    statement = select(JournalEntry).where(JournalEntry.user_id == current_user.id)
    if entry_type:
        statement = statement.where(JournalEntry.entry_type == entry_type)
    if start:
        statement = statement.where(JournalEntry.entry_date >= start)
    if end:
        statement = statement.where(JournalEntry.entry_date <= end)
    rows = session.exec(
        statement.order_by(JournalEntry.entry_date.desc()).limit(limit)
    ).all()
    return Page(data=[_public(session, row) for row in rows], count=len(rows))


@router.post("", response_model=JournalEntryPublic, status_code=201)
def create_entry(
    *, session: SessionDep, current_user: CurrentUser, payload: JournalEntryCreate
) -> JournalEntryPublic:
    data = payload.model_dump(exclude={"dimension_ids"})
    entry = JournalEntry(user_id=current_user.id, **data)
    session.add(entry)
    session.flush()
    for dimension_id in payload.dimension_ids:
        session.add(
            JournalEntryDimension(entry_id=entry.id, dimension_id=dimension_id)
        )
    audit.record(
        session=session,
        user=current_user,
        entity_type="journal_entry",
        entity_id=entry.id,
        action="create",
        payload={"entry_type": entry.entry_type},
    )
    session.commit()
    session.refresh(entry)
    return _public(session, entry)


@router.get("/{entry_id}", response_model=JournalEntryPublic)
def read_entry(
    entry_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> JournalEntryPublic:
    return _public(session, owned(session, JournalEntry, entry_id, current_user))


@router.patch("/{entry_id}", response_model=JournalEntryPublic)
def update_entry(
    entry_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: JournalEntryUpdate,
) -> JournalEntryPublic:
    entry = owned(session, JournalEntry, entry_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    dimension_ids = data.pop("dimension_ids", None)
    for key, value in data.items():
        setattr(entry, key, value)
    if dimension_ids is not None:
        _sync_dimensions(session, entry, dimension_ids)
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return _public(session, entry)


@router.delete("/{entry_id}", response_model=Message)
def delete_entry(
    entry_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    entry = owned(session, JournalEntry, entry_id, current_user)
    session.delete(entry)
    session.commit()
    return Message(message="Journal entry deleted")
