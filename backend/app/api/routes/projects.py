import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import Goal, LifeProject, ProjectGoalLink, ProjectTask
from app.models.enums import ProjectStatus, TaskStatus
from app.schemas.common import Message, Page
from app.schemas.projects import (
    ProjectCreate,
    ProjectDetail,
    ProjectPublic,
    ProjectUpdate,
    TaskCreate,
    TaskPublic,
    TaskUpdate,
)
from app.services import audit

router = APIRouter(prefix="/projects", tags=["projects"])
tasks_router = APIRouter(prefix="/tasks", tags=["projects"])


def _links(session: SessionDep, project_id: uuid.UUID) -> list[uuid.UUID]:
    rows = session.exec(
        select(ProjectGoalLink).where(ProjectGoalLink.project_id == project_id)
    ).all()
    return [row.goal_id for row in rows]


def _public(session: SessionDep, project: LifeProject) -> ProjectPublic:
    tasks = session.exec(
        select(ProjectTask).where(ProjectTask.project_id == project.id)
    ).all()
    item = ProjectPublic.model_validate(project)
    item.goal_ids = _links(session, project.id)
    item.task_count = len(tasks)
    item.tasks_done = sum(1 for task in tasks if task.status == TaskStatus.DONE)
    return item


@router.get("", response_model=Page[ProjectPublic])
def list_projects(
    session: SessionDep, current_user: CurrentUser, status: ProjectStatus | None = None
) -> Page[ProjectPublic]:
    statement = select(LifeProject).where(LifeProject.user_id == current_user.id)
    if status:
        statement = statement.where(LifeProject.status == status)
    rows = session.exec(statement.order_by(LifeProject.created_at.desc())).all()
    return Page(data=[_public(session, row) for row in rows], count=len(rows))


@router.post("", response_model=ProjectDetail, status_code=201)
def create_project(
    *, session: SessionDep, current_user: CurrentUser, payload: ProjectCreate
) -> ProjectDetail:
    data = payload.model_dump(exclude={"goal_ids"})
    project = LifeProject(user_id=current_user.id, **data)
    session.add(project)
    session.flush()
    for goal_id in payload.goal_ids:
        owned(session, Goal, goal_id, current_user)
        session.add(ProjectGoalLink(project_id=project.id, goal_id=goal_id))
    audit.record(
        session=session,
        user=current_user,
        entity_type="life_project",
        entity_id=project.id,
        action="create",
    )
    session.commit()
    session.refresh(project)
    detail = ProjectDetail.model_validate(_public(session, project))
    detail.tasks = []
    return detail


@router.get("/{project_id}", response_model=ProjectDetail)
def read_project(
    project_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> ProjectDetail:
    project = owned(session, LifeProject, project_id, current_user)
    tasks = session.exec(
        select(ProjectTask)
        .where(ProjectTask.project_id == project.id)
        .order_by(ProjectTask.position, ProjectTask.due_date)
    ).all()
    detail = ProjectDetail.model_validate(_public(session, project))
    detail.tasks = [TaskPublic.model_validate(row) for row in tasks]
    return detail


@router.patch("/{project_id}", response_model=ProjectPublic)
def update_project(
    project_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: ProjectUpdate,
) -> ProjectPublic:
    project = owned(session, LifeProject, project_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(project, key, value)
    if data.get("status") == ProjectStatus.COMPLETED and not project.completed_at:
        project.completed_at = datetime.now(UTC)
    commit(session, project)
    return _public(session, project)


@router.delete("/{project_id}", response_model=Message)
def delete_project(
    project_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    project = owned(session, LifeProject, project_id, current_user)
    session.delete(project)
    session.commit()
    return Message(message="Project deleted")


@router.post("/{project_id}/tasks", response_model=TaskPublic, status_code=201)
def create_task(
    project_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: TaskCreate,
) -> TaskPublic:
    project = owned(session, LifeProject, project_id, current_user)
    row = ProjectTask(project_id=project.id, **payload.model_dump())
    commit(session, row)
    return TaskPublic.model_validate(row)


def _owned_task(session: SessionDep, task_id: uuid.UUID, user) -> ProjectTask:
    row = session.get(ProjectTask, task_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Not found")
    owned(session, LifeProject, row.project_id, user)
    return row


@tasks_router.patch("/{task_id}", response_model=TaskPublic)
def update_task(
    task_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: TaskUpdate,
) -> TaskPublic:
    row = _owned_task(session, task_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(row, key, value)
    if data.get("status") == TaskStatus.DONE and not row.completed_at:
        row.completed_at = datetime.now(UTC)
    if data.get("status") not in (None, TaskStatus.DONE):
        row.completed_at = None
    commit(session, row)
    return TaskPublic.model_validate(row)


@tasks_router.delete("/{task_id}", response_model=Message)
def delete_task(
    task_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = _owned_task(session, task_id, current_user)
    session.delete(row)
    session.commit()
    return Message(message="Task deleted")
