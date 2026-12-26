import uuid
from datetime import date

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, owned
from app.models import JournalEntry, JournalEntryDimension, LifeDimension, User
from app.models.enums import EntryType
from app.schemas.common import Message, Page
from app.schemas.journal import (
    JournalEntryCreate,
    JournalEntryPublic,
    JournalEntryUpdate,
    MonthlyReflection,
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


def _check_dimensions(session: SessionDep, ids: list[uuid.UUID]) -> list[uuid.UUID]:
    unique = list(dict.fromkeys(ids))
    if unique:
        found = session.exec(select(LifeDimension.id).where(LifeDimension.id.in_(unique))).all()
        if len(found) != len(unique):
            raise HTTPException(status_code=422, detail="Unknown life dimension")
    return unique


def _month_start(month: str) -> date:
    try:
        return date.fromisoformat(f"{month}-01")
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Month must be YYYY-MM") from error


def _reflection(session: SessionDep, user_id: uuid.UUID, start: date) -> JournalEntry | None:
    return session.exec(
        select(JournalEntry).where(
            JournalEntry.user_id == user_id,
            JournalEntry.entry_type == EntryType.MONTHLY_REFLECTION,
            JournalEntry.entry_date == start,
        )
    ).first()


@router.get("/achievements", response_model=Page[JournalEntryPublic])
def list_achievements(
    session: SessionDep,
    current_user: CurrentUser,
    start: date | None = None,
    end: date | None = None,
) -> Page[JournalEntryPublic]:
    statement = select(JournalEntry).where(
        JournalEntry.user_id == current_user.id,
        JournalEntry.entry_type == EntryType.ACHIEVEMENT,
    )
    if start:
        statement = statement.where(JournalEntry.entry_date >= start)
    if end:
        statement = statement.where(JournalEntry.entry_date <= end)
    rows = session.exec(
        statement.order_by(JournalEntry.entry_date, JournalEntry.created_at)
    ).all()
    # One query for all the dimension links, not one per entry.
    links: dict[uuid.UUID, list[uuid.UUID]] = {}
    for link in session.exec(
        select(JournalEntryDimension).where(
            JournalEntryDimension.entry_id.in_([row.id for row in rows])
        )
    ):
        links.setdefault(link.entry_id, []).append(link.dimension_id)
    data = []
    for row in rows:
        item = JournalEntryPublic.model_validate(row)
        item.dimension_ids = links.get(row.id, [])
        data.append(item)
    return Page(data=data, count=len(data))


@router.get("/reflections/{month}")
def read_reflection(month: str, session: SessionDep, current_user: CurrentUser) -> dict:
    row = _reflection(session, current_user.id, _month_start(month))
    return {"responses": (row.prompt_responses or {}) if row else {}}


@router.put("/reflections/{month}")
def save_reflection(
    month: str, payload: MonthlyReflection, session: SessionDep, current_user: CurrentUser
) -> dict:
    start = _month_start(month)
    # Lock the user row so two saves cannot create two reflections for one month.
    session.exec(select(User).where(User.id == current_user.id).with_for_update()).one()
    row = _reflection(session, current_user.id, start) or JournalEntry(
        user_id=current_user.id,
        entry_date=start,
        entry_type=EntryType.MONTHLY_REFLECTION,
        content="",
    )
    row.prompt_responses = {k: v.strip() for k, v in payload.responses.items() if v.strip()}
    session.add(row)
    audit.record(
        session=session, user=current_user, entity_type="journal_entry",
        entity_id=row.id, action="update", payload={"entry_type": row.entry_type},
    )
    session.commit()
    return {"responses": row.prompt_responses}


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
    else:
        statement = statement.where(JournalEntry.entry_type != EntryType.MONTHLY_REFLECTION)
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
    dimension_ids = _check_dimensions(session, payload.dimension_ids)
    data = payload.model_dump(exclude={"dimension_ids"})
    entry = JournalEntry(user_id=current_user.id, **data)
    session.add(entry)
    session.flush()
    for dimension_id in dimension_ids:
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
    # Explicit nulls must not wipe required columns.
    for key in ("entry_date", "entry_type", "content", "ai_processing_allowed"):
        if key in data and data[key] is None:
            del data[key]
    for key, value in data.items():
        setattr(entry, key, value)
    if entry.entry_type == EntryType.ACHIEVEMENT:
        if not (entry.title or "").strip():
            raise HTTPException(status_code=422, detail="An achievement needs a title")
    elif entry.entry_type != EntryType.MONTHLY_REFLECTION and not entry.content:
        raise HTTPException(status_code=422, detail="Content is required")
    if dimension_ids is not None:
        _sync_dimensions(session, entry, _check_dimensions(session, dimension_ids))
    session.add(entry)
    audit.record(
        session=session, user=current_user, entity_type="journal_entry",
        entity_id=entry.id, action="update", payload={"fields": sorted(data)},
    )
    session.commit()
    session.refresh(entry)
    return _public(session, entry)


@router.delete("/{entry_id}", response_model=Message)
def delete_entry(
    entry_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    entry = owned(session, JournalEntry, entry_id, current_user)
    audit.record(
        session=session, user=current_user, entity_type="journal_entry",
        entity_id=entry.id, action="delete", payload={"entry_type": entry.entry_type},
    )
    session.delete(entry)
    session.commit()
    return Message(message="Journal entry deleted")
