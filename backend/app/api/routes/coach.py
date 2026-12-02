import uuid
from datetime import UTC, date, datetime

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.ai.coach import run_coaching
from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.core.config import settings
from app.models import CoachingRecommendation
from app.models.enums import RecommendationStatus
from app.schemas.coach import (
    CoachRequest,
    CoachRunResult,
    ContextPreview,
    RecommendationDecision,
    RecommendationEvaluation,
    RecommendationPublic,
)
from app.schemas.common import Page
from app.services import audit
from app.services import settings as settings_service
from app.services.analytics import dimension_scores

router = APIRouter(prefix="/coach", tags=["coach"])
recommendations_router = APIRouter(
    prefix="/recommendations", tags=["recommendations"]
)

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    RecommendationStatus.PROPOSED: {
        RecommendationStatus.ACCEPTED,
        RecommendationStatus.REJECTED,
        RecommendationStatus.DEFERRED,
        RecommendationStatus.CANCELLED,
    },
    RecommendationStatus.ACCEPTED: {
        RecommendationStatus.SCHEDULED,
        RecommendationStatus.IN_PROGRESS,
        RecommendationStatus.CANCELLED,
    },
    RecommendationStatus.SCHEDULED: {
        RecommendationStatus.IN_PROGRESS,
        RecommendationStatus.CANCELLED,
    },
    RecommendationStatus.IN_PROGRESS: {
        RecommendationStatus.EVALUATED,
        RecommendationStatus.CANCELLED,
    },
    RecommendationStatus.DEFERRED: {
        RecommendationStatus.PROPOSED,
        RecommendationStatus.CANCELLED,
    },
}


@router.post("/run", response_model=CoachRunResult)
def run_coach(
    *, session: SessionDep, current_user: CurrentUser, payload: CoachRequest
) -> CoachRunResult:
    result = run_coaching(session, current_user, payload)
    return CoachRunResult(
        interaction_id=result["interaction_id"],
        provider=result["provider"],
        model=result["model"],
        ai_mode=result["ai_mode"],
        available=result["available"],
        message=result["message"],
        recommendations=[
            RecommendationPublic.model_validate(row)
            for row in result["recommendations"]
        ],
    )


@router.get("/context-preview", response_model=ContextPreview)
def context_preview(
    session: SessionDep, current_user: CurrentUser
) -> ContextPreview:
    """Shows exactly what the coach is allowed to read before anything is sent."""
    user_settings = settings_service.get_or_create(session, current_user)
    dimensions = dimension_scores(session, current_user, date.today())
    from app.models import Goal, Habit, JournalEntry
    from app.models.enums import GoalStatus

    active_goals = session.exec(
        select(Goal).where(
            Goal.user_id == current_user.id,
            Goal.status.in_((GoalStatus.PLANNED, GoalStatus.ACTIVE)),
        )
    ).all()
    habits = session.exec(
        select(Habit).where(Habit.user_id == current_user.id, Habit.is_active == True)  # noqa: E712
    ).all()
    journal = session.exec(
        select(JournalEntry).where(
            JournalEntry.user_id == current_user.id,
            JournalEntry.ai_processing_allowed == True,  # noqa: E712
        )
    ).all()
    recommendations = session.exec(
        select(CoachingRecommendation).where(
            CoachingRecommendation.user_id == current_user.id
        )
    ).all()
    return ContextPreview(
        ai_mode=user_settings.ai_mode,
        includes_journal=(
            user_settings.allow_journal_ai and settings.AI_SEND_JOURNAL
        ),
        dimension_count=len([row for row in dimensions if row["latest_score"] is not None]),
        active_goal_count=len(active_goals),
        habit_count=len(habits),
        journal_entry_count=len(journal),
        recommendation_count=len(recommendations),
        generated_at=datetime.now(UTC),
    )


@recommendations_router.get("", response_model=Page[RecommendationPublic])
def list_recommendations(
    session: SessionDep,
    current_user: CurrentUser,
    status: RecommendationStatus | None = None,
) -> Page[RecommendationPublic]:
    statement = select(CoachingRecommendation).where(
        CoachingRecommendation.user_id == current_user.id
    )
    if status:
        statement = statement.where(CoachingRecommendation.status == status)
    rows = session.exec(
        statement.order_by(CoachingRecommendation.created_at.desc())
    ).all()
    return Page(
        data=[RecommendationPublic.model_validate(row) for row in rows],
        count=len(rows),
    )


@recommendations_router.patch("/{recommendation_id}/decision", response_model=RecommendationPublic)
def decide(
    recommendation_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: RecommendationDecision,
) -> RecommendationPublic:
    row = owned(session, CoachingRecommendation, recommendation_id, current_user)
    allowed = ALLOWED_TRANSITIONS.get(row.status, set())
    if payload.status not in allowed:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot move a {row.status} recommendation to {payload.status}",
        )
    if payload.status == RecommendationStatus.REJECTED and not payload.note:
        raise HTTPException(
            status_code=400, detail="Record why you are rejecting this proposal"
        )
    row.status = payload.status
    row.decided_at = datetime.now(UTC)
    row.decision_note = payload.note
    audit.record(
        session=session,
        user=current_user,
        entity_type="coaching_recommendation",
        entity_id=row.id,
        action=f"decision_{payload.status}",
        payload={"note": payload.note},
    )
    commit(session, row)
    return RecommendationPublic.model_validate(row)


@recommendations_router.patch("/{recommendation_id}/evaluate", response_model=RecommendationPublic)
def evaluate(
    recommendation_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: RecommendationEvaluation,
) -> RecommendationPublic:
    row = owned(session, CoachingRecommendation, recommendation_id, current_user)
    if row.status != RecommendationStatus.IN_PROGRESS:
        raise HTTPException(
            status_code=409,
            detail="Only an in-progress recommendation can be evaluated",
        )
    row.status = payload.status
    row.evaluated_at = datetime.now(UTC)
    row.evaluation_outcome = payload.outcome
    audit.record(
        session=session,
        user=current_user,
        entity_type="coaching_recommendation",
        entity_id=row.id,
        action="evaluate",
        payload={"outcome": payload.outcome},
    )
    commit(session, row)
    return RecommendationPublic.model_validate(row)
