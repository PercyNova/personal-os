import uuid

from fastapi import APIRouter
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import Review
from app.schemas.coach import ReviewCreate, ReviewPublic
from app.schemas.common import Message, Page
from app.services import reviews as review_service

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("", response_model=Page[ReviewPublic])
def list_reviews(
    session: SessionDep, current_user: CurrentUser
) -> Page[ReviewPublic]:
    rows = session.exec(
        select(Review)
        .where(Review.user_id == current_user.id)
        .order_by(Review.period_end.desc())
    ).all()
    return Page(data=[ReviewPublic.model_validate(row) for row in rows], count=len(rows))


@router.post("", response_model=ReviewPublic, status_code=201)
def create_review(
    *, session: SessionDep, current_user: CurrentUser, payload: ReviewCreate
) -> ReviewPublic:
    summary, findings = review_service.generate(
        session,
        current_user,
        payload.period_type,
        payload.period_start,
        payload.period_end,
    )
    row = Review(
        user_id=current_user.id,
        period_type=payload.period_type,
        period_start=payload.period_start,
        period_end=payload.period_end,
        summary=summary,
        findings=findings,
        status="final",
    )
    commit(session, row)
    return ReviewPublic.model_validate(row)


@router.get("/{review_id}", response_model=ReviewPublic)
def read_review(
    review_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> ReviewPublic:
    return ReviewPublic.model_validate(
        owned(session, Review, review_id, current_user)
    )


@router.delete("/{review_id}", response_model=Message)
def delete_review(
    review_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    row = owned(session, Review, review_id, current_user)
    session.delete(row)
    session.commit()
    return Message(message="Review deleted")
