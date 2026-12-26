from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Query
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit
from app.models import HealthMetric, HealthProfile, WorkoutSession
from app.schemas.health import (
    HealthMetricCreate,
    HealthMetricPublic,
    HealthOverview,
    HealthProfilePublic,
    HealthProfileUpdate,
    WorkoutSummary,
)
from app.services import audit

router = APIRouter(prefix="/health", tags=["health"])

UNITS = {
    "weight_kg": "kg", "sleep_hours": "hours", "waist_cm": "cm",
    "resting_heart_rate_bpm": "bpm", "systolic_bp": "mmHg",
    "diastolic_bp": "mmHg", "steps": "steps", "water_ml": "ml",
}


def _get_profile(session: SessionDep, user: CurrentUser) -> HealthProfile:
    profile = session.exec(
        select(HealthProfile).where(HealthProfile.user_id == user.id)
    ).first()
    if profile:
        return profile
    profile = HealthProfile(user_id=user.id)
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return profile


def _metric(row: HealthMetric) -> HealthMetricPublic:
    return HealthMetricPublic.model_validate(row)


@router.get("/profile", response_model=HealthProfilePublic)
def read_health_profile(session: SessionDep, current_user: CurrentUser) -> HealthProfilePublic:
    return HealthProfilePublic.model_validate(_get_profile(session, current_user))


@router.patch("/profile", response_model=HealthProfilePublic)
def update_health_profile(
    *, session: SessionDep, current_user: CurrentUser, payload: HealthProfileUpdate
) -> HealthProfilePublic:
    profile = _get_profile(session, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(profile, key, value)
    audit.record(
        session=session, user=current_user, entity_type="health_profile",
        entity_id=profile.id, action="update", payload={"fields": sorted(data)},
    )
    commit(session, profile)
    return HealthProfilePublic.model_validate(profile)


@router.get("/metrics", response_model=list[HealthMetricPublic])
def list_health_metrics(
    session: SessionDep, current_user: CurrentUser,
    metric_type: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
) -> list[HealthMetricPublic]:
    statement = select(HealthMetric).where(HealthMetric.user_id == current_user.id)
    if metric_type:
        statement = statement.where(HealthMetric.metric_type == metric_type)
    rows = session.exec(statement.order_by(HealthMetric.recorded_at.desc()).limit(limit)).all()
    return [_metric(row) for row in rows]


@router.post("/metrics", response_model=HealthMetricPublic, status_code=201)
def create_health_metric(
    *, session: SessionDep, current_user: CurrentUser, payload: HealthMetricCreate
) -> HealthMetricPublic:
    row = HealthMetric(
        user_id=current_user.id, metric_type=payload.metric_type,
        value=payload.value, unit=UNITS[payload.metric_type],
        recorded_at=payload.recorded_at, notes=payload.notes,
    )
    audit.record(
        session=session, user=current_user, entity_type="health_metric",
        entity_id=row.id, action="create", payload={"metric_type": row.metric_type},
    )
    commit(session, row)
    return _metric(row)


@router.get("/overview", response_model=HealthOverview)
def read_health_overview(session: SessionDep, current_user: CurrentUser) -> HealthOverview:
    profile = _get_profile(session, current_user)
    rows = session.exec(
        select(HealthMetric)
        .where(HealthMetric.user_id == current_user.id)
        .order_by(HealthMetric.recorded_at.desc())
        .limit(500)
    ).all()
    weights = session.exec(
        select(HealthMetric)
        .where(
            HealthMetric.user_id == current_user.id,
            HealthMetric.metric_type == "weight_kg",
        )
        .order_by(HealthMetric.recorded_at.desc())
        .limit(500)
    ).all()
    sleeps = [row for row in rows if row.metric_type == "sleep_hours"]
    cutoff = datetime.now(UTC) - timedelta(days=7)
    recent_sleep = [row.value for row in sleeps if row.recorded_at >= cutoff]
    recent_hr = [
        row.value for row in rows
        if row.metric_type == "resting_heart_rate_bpm" and row.recorded_at >= cutoff
    ]
    workout = session.exec(
        select(WorkoutSession)
        .where(WorkoutSession.user_id == current_user.id)
        .order_by(WorkoutSession.performed_at.desc())
        .limit(1)
    ).first()
    return HealthOverview(
        profile=HealthProfilePublic.model_validate(profile),
        latest_weight=_metric(weights[0]) if weights else None,
        weight_history=[_metric(row) for row in reversed(weights[:500])],
        latest_sleep=_metric(sleeps[0]) if sleeps else None,
        average_sleep_7d=round(sum(recent_sleep) / len(recent_sleep), 1) if recent_sleep else None,
        average_resting_heart_rate_7d=round(sum(recent_hr) / len(recent_hr), 1) if recent_hr else None,
        last_workout=WorkoutSummary(
            title=workout.title, performed_at=workout.performed_at,
            duration_minutes=workout.duration_minutes,
        ) if workout else None,
    )
