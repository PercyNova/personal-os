import uuid

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import Assessment, DimensionCategory, LifeDimension
from app.models.enums import RecordStatus
from app.schemas.common import Message, Page
from app.schemas.dimensions import (
    AssessmentCreate,
    AssessmentPublic,
    AssessmentRevise,
    DimensionCategoryCreate,
    DimensionCategoryPublic,
    LifeDimensionPublic,
)
from app.services import audit

router = APIRouter(prefix="/dimensions", tags=["dimensions"])
assessments_router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.get("", response_model=list[LifeDimensionPublic])
def list_dimensions(
    session: SessionDep, current_user: CurrentUser
) -> list[LifeDimensionPublic]:
    rows = session.exec(select(LifeDimension).order_by(LifeDimension.position)).all()
    return [LifeDimensionPublic.model_validate(row) for row in rows]


@router.get("/{code}", response_model=LifeDimensionPublic)
def read_dimension(
    code: str, session: SessionDep, current_user: CurrentUser
) -> LifeDimensionPublic:
    row = session.exec(
        select(LifeDimension).where(LifeDimension.code == code.upper())
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="Dimension not found")
    return LifeDimensionPublic.model_validate(row)


@router.get("/{code}/categories", response_model=Page[DimensionCategoryPublic])
def list_categories(
    code: str, session: SessionDep, current_user: CurrentUser
) -> Page[DimensionCategoryPublic]:
    dimension = session.exec(
        select(LifeDimension).where(LifeDimension.code == code.upper())
    ).first()
    if not dimension:
        raise HTTPException(status_code=404, detail="Dimension not found")
    rows = session.exec(
        select(DimensionCategory).where(
            DimensionCategory.user_id == current_user.id,
            DimensionCategory.dimension_id == dimension.id,
        )
    ).all()
    return Page(
        data=[DimensionCategoryPublic.model_validate(row) for row in rows],
        count=len(rows),
    )


@router.post("/categories", response_model=DimensionCategoryPublic, status_code=201)
def create_category(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: DimensionCategoryCreate,
) -> DimensionCategoryPublic:
    if not session.get(LifeDimension, payload.dimension_id):
        raise HTTPException(status_code=404, detail="Dimension not found")
    existing = session.exec(
        select(DimensionCategory).where(
            DimensionCategory.user_id == current_user.id,
            DimensionCategory.dimension_id == payload.dimension_id,
            DimensionCategory.name == payload.name,
        )
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Category already exists")
    row = DimensionCategory(user_id=current_user.id, **payload.model_dump())
    commit(session, row)
    return DimensionCategoryPublic.model_validate(row)


@router.delete("/categories/{category_id}", response_model=Message)
def delete_category(
    category_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = owned(session, DimensionCategory, category_id, current_user)
    session.delete(row)
    session.commit()
    return Message(message="Category deleted")


@router.get("/{code}/assessments", response_model=Page[AssessmentPublic])
def list_assessments(
    code: str,
    session: SessionDep,
    current_user: CurrentUser,
    include_superseded: bool = False,
) -> Page[AssessmentPublic]:
    dimension = session.exec(
        select(LifeDimension).where(LifeDimension.code == code.upper())
    ).first()
    if not dimension:
        raise HTTPException(status_code=404, detail="Dimension not found")
    statement = select(Assessment).where(
        Assessment.user_id == current_user.id,
        Assessment.dimension_id == dimension.id,
    )
    if not include_superseded:
        statement = statement.where(Assessment.status != RecordStatus.SUPERSEDED)
    rows = session.exec(statement.order_by(Assessment.created_at.desc())).all()
    return Page(
        data=[AssessmentPublic.model_validate(row) for row in rows],
        count=len(rows),
    )


@assessments_router.post("", response_model=AssessmentPublic, status_code=201)
def create_assessment(
    *, session: SessionDep, current_user: CurrentUser, payload: AssessmentCreate
) -> AssessmentPublic:
    if not session.get(LifeDimension, payload.dimension_id):
        raise HTTPException(status_code=404, detail="Dimension not found")
    if payload.category_id and not session.get(DimensionCategory, payload.category_id):
        raise HTTPException(status_code=404, detail="Category not found")
    row = Assessment(
        user_id=current_user.id,
        status=RecordStatus.ACTIVE,
        **payload.model_dump(),
    )
    audit.record(
        session=session,
        user=current_user,
        entity_type="assessment",
        entity_id=row.id,
        action="create",
    )
    commit(session, row)
    return AssessmentPublic.model_validate(row)


@assessments_router.post("/{assessment_id}/revise", response_model=AssessmentPublic)
def revise_assessment(
    assessment_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: AssessmentRevise,
) -> AssessmentPublic:
    """History is never rewritten. A correction supersedes the old record."""
    previous = owned(session, Assessment, assessment_id, current_user)
    if previous.status == RecordStatus.SUPERSEDED:
        raise HTTPException(status_code=409, detail="Assessment already superseded")
    revised = Assessment(
        user_id=current_user.id,
        dimension_id=previous.dimension_id,
        category_id=previous.category_id,
        assessment_type=previous.assessment_type,
        score=payload.score if payload.score is not None else previous.score,
        unit=payload.unit if payload.unit is not None else previous.unit,
        qualitative_notes=payload.qualitative_notes
        if payload.qualitative_notes is not None
        else previous.qualitative_notes,
        period_start=previous.period_start,
        period_end=previous.period_end,
        source=previous.source,
        status=RecordStatus.ACTIVE,
        supersede_reason=payload.reason,
    )
    session.add(revised)
    session.flush()
    previous.status = RecordStatus.SUPERSEDED
    previous.superseded_by_id = revised.id
    audit.record(
        session=session,
        user=current_user,
        entity_type="assessment",
        entity_id=revised.id,
        action="revise",
        payload={"superseded": str(previous.id), "reason": payload.reason},
    )
    commit(session, revised, previous)
    return AssessmentPublic.model_validate(revised)
