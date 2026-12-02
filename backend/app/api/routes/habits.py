import uuid
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import Goal, Habit, HabitGoalLink, HabitLog
from app.schemas.common import Message, Page
from app.schemas.habits import (
    HabitCreate,
    HabitLogCreate,
    HabitLogPublic,
    HabitPublic,
    HabitStats,
    HabitUpdate,
    HabitWithStats,
)
from app.services import audit
from app.services.habits import compute_stats, expected_dates

router = APIRouter(prefix="/habits", tags=["habits"])


def _logs(session: SessionDep, habit_id: uuid.UUID, start: date, end: date):
    return list(
        session.exec(
            select(HabitLog).where(
                HabitLog.habit_id == habit_id,
                HabitLog.log_date >= start,
                HabitLog.log_date <= end,
            )
        ).all()
    )


@router.get("", response_model=Page[HabitWithStats])
def list_habits(
    session: SessionDep,
    current_user: CurrentUser,
    window_days: int = Query(default=28, ge=1, le=365),
    include_inactive: bool = False,
) -> Page[HabitWithStats]:
    statement = select(Habit).where(Habit.user_id == current_user.id)
    if not include_inactive:
        statement = statement.where(Habit.is_active == True)  # noqa: E712
    habits = session.exec(statement.order_by(Habit.created_at)).all()
    end = date.today()
    start = end - timedelta(days=window_days - 1)
    data = []
    for habit in habits:
        item = HabitWithStats.model_validate(habit)
        logs = _logs(session, habit.id, start, end)
        stats = compute_stats(habit, logs, start, end)
        item.stats = HabitStats(**stats)
        item.today_status = next(
            (log.status for log in logs if log.log_date == end), None
        )
        data.append(item)
    return Page(data=data, count=len(data))


@router.get("/today", response_model=list[HabitWithStats])
def habits_today(
    session: SessionDep, current_user: CurrentUser
) -> list[HabitWithStats]:
    today = date.today()
    habits = session.exec(
        select(Habit).where(
            Habit.user_id == current_user.id, Habit.is_active == True  # noqa: E712
        )
    ).all()
    due = [habit for habit in habits if today in expected_dates(habit, today, today)]
    data = []
    for habit in due:
        item = HabitWithStats.model_validate(habit)
        logs = _logs(session, habit.id, today - timedelta(days=27), today)
        item.stats = HabitStats(
            **compute_stats(habit, logs, today - timedelta(days=27), today)
        )
        item.today_status = next(
            (log.status for log in logs if log.log_date == today), None
        )
        data.append(item)
    return data


@router.post("", response_model=HabitPublic, status_code=201)
def create_habit(
    *, session: SessionDep, current_user: CurrentUser, payload: HabitCreate
) -> HabitPublic:
    habit = Habit(user_id=current_user.id, **payload.model_dump())
    audit.record(
        session=session,
        user=current_user,
        entity_type="habit",
        entity_id=habit.id,
        action="create",
    )
    commit(session, habit)
    return HabitPublic.model_validate(habit)


@router.get("/{habit_id}", response_model=HabitWithStats)
def read_habit(
    habit_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
    window_days: int = Query(default=28, ge=1, le=365),
) -> HabitWithStats:
    habit = owned(session, Habit, habit_id, current_user)
    end = date.today()
    start = end - timedelta(days=window_days - 1)
    item = HabitWithStats.model_validate(habit)
    item.stats = HabitStats(
        **compute_stats(habit, _logs(session, habit.id, start, end), start, end)
    )
    return item


@router.patch("/{habit_id}", response_model=HabitPublic)
def update_habit(
    habit_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: HabitUpdate,
) -> HabitPublic:
    habit = owned(session, Habit, habit_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(habit, key, value)
    audit.record(
        session=session,
        user=current_user,
        entity_type="habit",
        entity_id=habit.id,
        action="update",
        payload={"fields": sorted(data)},
    )
    commit(session, habit)
    return HabitPublic.model_validate(habit)


@router.delete("/{habit_id}", response_model=Message)
def delete_habit(
    habit_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    habit = owned(session, Habit, habit_id, current_user)
    session.delete(habit)
    session.commit()
    return Message(message="Habit deleted")


@router.get("/{habit_id}/logs", response_model=Page[HabitLogPublic])
def list_logs(
    habit_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
    start: date | None = None,
    end: date | None = None,
) -> Page[HabitLogPublic]:
    habit = owned(session, Habit, habit_id, current_user)
    statement = select(HabitLog).where(HabitLog.habit_id == habit.id)
    if start:
        statement = statement.where(HabitLog.log_date >= start)
    if end:
        statement = statement.where(HabitLog.log_date <= end)
    rows = session.exec(statement.order_by(HabitLog.log_date.desc())).all()
    return Page(
        data=[HabitLogPublic.model_validate(row) for row in rows], count=len(rows)
    )


@router.put("/{habit_id}/logs", response_model=HabitLogPublic)
def upsert_log(
    habit_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: HabitLogCreate,
) -> HabitLogPublic:
    habit = owned(session, Habit, habit_id, current_user)
    if payload.log_date > date.today():
        raise HTTPException(status_code=400, detail="Cannot log a future date")
    row = session.exec(
        select(HabitLog).where(
            HabitLog.habit_id == habit.id, HabitLog.log_date == payload.log_date
        )
    ).first()
    if row is None:
        row = HabitLog(
            habit_id=habit.id,
            user_id=current_user.id,
            logged_at=datetime.now(UTC),
            **payload.model_dump(),
        )
    else:
        for key, value in payload.model_dump().items():
            setattr(row, key, value)
        row.logged_at = datetime.now(UTC)
    commit(session, row)
    return HabitLogPublic.model_validate(row)


@router.delete("/{habit_id}/logs/{log_id}", response_model=Message)
def delete_log(
    habit_id: uuid.UUID,
    log_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
) -> Message:
    owned(session, Habit, habit_id, current_user)
    row = session.get(HabitLog, log_id)
    if row is None or row.habit_id != habit_id:
        raise HTTPException(status_code=404, detail="Not found")
    session.delete(row)
    session.commit()
    return Message(message="Log deleted")


@router.get("/{habit_id}/stats", response_model=HabitStats)
def habit_stats(
    habit_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
    start: date | None = None,
    end: date | None = None,
) -> HabitStats:
    habit = owned(session, Habit, habit_id, current_user)
    end = end or date.today()
    start = start or end - timedelta(days=27)
    return HabitStats(
        **compute_stats(habit, _logs(session, habit.id, start, end), start, end)
    )


@router.post("/{habit_id}/goals/{goal_id}", response_model=Message, status_code=201)
def link_goal(
    habit_id: uuid.UUID,
    goal_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
) -> Message:
    owned(session, Habit, habit_id, current_user)
    owned(session, Goal, goal_id, current_user)
    existing = session.exec(
        select(HabitGoalLink).where(
            HabitGoalLink.habit_id == habit_id, HabitGoalLink.goal_id == goal_id
        )
    ).first()
    if not existing:
        commit(session, HabitGoalLink(habit_id=habit_id, goal_id=goal_id))
    return Message(message="Habit linked to goal")
