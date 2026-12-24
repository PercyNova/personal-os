import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import Goal, Milestone
from app.models.enums import GoalStatus, MilestoneStatus
from app.schemas.common import Message, Page
from app.schemas.goals import (
    GoalComplete,
    GoalCreate,
    GoalDetail,
    GoalPublic,
    GoalUpdate,
    MilestoneCreate,
    MilestonePublic,
    MilestoneUpdate,
)
from app.services import audit

router = APIRouter(prefix="/goals", tags=["goals"])
milestones_router = APIRouter(prefix="/milestones", tags=["goals"])



def _has_reached_numeric_target(goal: Goal) -> bool:
    if (
        goal.baseline_value is None
        or goal.target_value is None
        or goal.current_value is None
    ):
        return False
    if goal.target_value >= goal.baseline_value:
        return goal.current_value >= goal.target_value
    return goal.current_value <= goal.target_value


@router.get("", response_model=Page[GoalPublic])
def list_goals(
    session: SessionDep,
    current_user: CurrentUser,
    status: GoalStatus | None = None,
    dimension_id: uuid.UUID | None = None,
) -> Page[GoalPublic]:
    statement = select(Goal).where(Goal.user_id == current_user.id)
    if status:
        statement = statement.where(Goal.status == status)
    if dimension_id:
        statement = statement.where(Goal.dimension_id == dimension_id)
    rows = session.exec(
        statement.order_by(Goal.priority, Goal.target_date.is_(None), Goal.target_date)
    ).all()
    return Page(data=[GoalPublic.model_validate(row) for row in rows], count=len(rows))


@router.post("", response_model=GoalDetail, status_code=201)
def create_goal(
    *, session: SessionDep, current_user: CurrentUser, payload: GoalCreate
) -> GoalDetail:
    goal = Goal(user_id=current_user.id, **payload.model_dump())
    audit.record(
        session=session,
        user=current_user,
        entity_type="goal",
        entity_id=goal.id,
        action="create",
    )
    commit(session, goal)
    detail = GoalDetail.model_validate(goal)
    detail.milestones = []
    return detail


@router.get("/{goal_id}", response_model=GoalDetail)
def read_goal(
    goal_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> GoalDetail:
    goal = owned(session, Goal, goal_id, current_user)
    milestones = session.exec(
        select(Milestone)
        .where(Milestone.goal_id == goal.id)
        .order_by(Milestone.position, Milestone.due_date)
    ).all()
    detail = GoalDetail.model_validate(goal)
    detail.milestones = [
        MilestonePublic.model_validate(row) for row in milestones
    ]
    return detail


@router.patch("/{goal_id}", response_model=GoalPublic)
def update_goal(
    goal_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: GoalUpdate,
) -> GoalPublic:
    goal = owned(session, Goal, goal_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(goal, key, value)
    if data.get("status") == GoalStatus.COMPLETED and (
        goal.baseline_value is not None
        and goal.target_value is not None
        and not _has_reached_numeric_target(goal)
    ):
        raise HTTPException(
            status_code=422,
            detail="The numeric target must be reached before completing this goal.",
        )
    if data.get("status") == GoalStatus.COMPLETED and not goal.completed_at:
        goal.completed_at = datetime.now(UTC)
    if data.get("status") not in (None, GoalStatus.COMPLETED):
        goal.completed_at = None
    audit.record(
        session=session,
        user=current_user,
        entity_type="goal",
        entity_id=goal.id,
        action="update",
        payload={"fields": sorted(data)},
    )
    commit(session, goal)
    return GoalPublic.model_validate(goal)


@router.post("/{goal_id}/complete", response_model=GoalPublic)
def complete_goal(
    goal_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: GoalComplete,
) -> GoalPublic:
    goal = owned(session, Goal, goal_id, current_user)
    if (
        goal.baseline_value is not None
        and goal.target_value is not None
        and not _has_reached_numeric_target(goal)
    ):
        raise HTTPException(
            status_code=422,
            detail="The numeric target must be reached before completing this goal.",
        )
    goal.status = GoalStatus.COMPLETED
    goal.completed_at = datetime.now(UTC)
    goal.completion_evidence = payload.evidence
    audit.record(
        session=session,
        user=current_user,
        entity_type="goal",
        entity_id=goal.id,
        action="complete",
        payload={"evidence": payload.evidence},
    )
    commit(session, goal)
    return GoalPublic.model_validate(goal)


@router.delete("/{goal_id}", response_model=Message)
def delete_goal(
    goal_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    goal = owned(session, Goal, goal_id, current_user)
    session.delete(goal)
    session.commit()
    return Message(message="Goal deleted")


@router.post("/{goal_id}/milestones", response_model=MilestonePublic, status_code=201)
def create_milestone(
    goal_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: MilestoneCreate,
) -> MilestonePublic:
    goal = owned(session, Goal, goal_id, current_user)
    row = Milestone(goal_id=goal.id, **payload.model_dump())
    commit(session, row)
    return MilestonePublic.model_validate(row)


def _owned_milestone(session: SessionDep, milestone_id: uuid.UUID, user) -> Milestone:
    row = session.get(Milestone, milestone_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Not found")
    owned(session, Goal, row.goal_id, user)
    return row


@milestones_router.patch("/{milestone_id}", response_model=MilestonePublic)
def update_milestone(
    milestone_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: MilestoneUpdate,
) -> MilestonePublic:
    row = _owned_milestone(session, milestone_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(row, key, value)
    if data.get("status") == MilestoneStatus.COMPLETED and not row.completed_at:
        row.completed_at = datetime.now(UTC)
    if data.get("status") not in (None, MilestoneStatus.COMPLETED):
        row.completed_at = None
    commit(session, row)
    return MilestonePublic.model_validate(row)


@milestones_router.delete("/{milestone_id}", response_model=Message)
def delete_milestone(
    milestone_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = _owned_milestone(session, milestone_id, current_user)
    session.delete(row)
    session.commit()
    return Message(message="Milestone deleted")
