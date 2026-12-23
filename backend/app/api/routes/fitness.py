import uuid

from fastapi import APIRouter, Query
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, owned
from app.models import WorkoutSession, WorkoutSet
from app.schemas.common import Page
from app.schemas.fitness import (
    ExercisePublic,
    HevyImportRequest,
    HevyImportResult,
    WorkoutSessionCreate,
    WorkoutSessionPublic,
    WorkoutSetPublic,
)
from app.services import audit

router = APIRouter(prefix="/fitness", tags=["fitness"])

# A small, original starter catalogue. Exercise data and media are not copied from OpenGym.
EXERCISES = [
    ExercisePublic(slug="push-up", name="Push-up", category="strength", equipment="Bodyweight", muscle_group="Chest", difficulty="Beginner", alternatives=["Incline push-up", "Chest press machine"]),
    ExercisePublic(slug="incline-push-up", name="Incline push-up", category="strength", equipment="Bodyweight / bench", muscle_group="Chest", difficulty="Beginner", alternatives=["Wall push-up", "Chest press machine"]),
    ExercisePublic(slug="chest-press-machine", name="Chest press machine", category="strength", equipment="Machine", muscle_group="Chest", difficulty="Beginner", alternatives=["Dumbbell floor press", "Incline push-up"]),
    ExercisePublic(slug="lat-pulldown", name="Lat pulldown", category="strength", equipment="Cable machine", muscle_group="Back", difficulty="Beginner", alternatives=["Resistance-band pulldown", "Assisted pull-up"]),
    ExercisePublic(slug="seated-row", name="Seated cable row", category="strength", equipment="Cable machine", muscle_group="Back", difficulty="Beginner", alternatives=["Dumbbell row", "Resistance-band row"]),
    ExercisePublic(slug="goblet-squat", name="Goblet squat", category="strength", equipment="Dumbbell", muscle_group="Legs", difficulty="Beginner", alternatives=["Box squat", "Leg press"]),
    ExercisePublic(slug="leg-press", name="Leg press", category="strength", equipment="Machine", muscle_group="Legs", difficulty="Beginner", alternatives=["Goblet squat", "Sit-to-stand"]),
    ExercisePublic(slug="romanian-deadlift", name="Romanian deadlift", category="strength", equipment="Dumbbells", muscle_group="Hamstrings / glutes", difficulty="Intermediate", alternatives=["Hip hinge", "Cable pull-through"]),
    ExercisePublic(slug="shoulder-press", name="Seated shoulder press", category="strength", equipment="Dumbbells / machine", muscle_group="Shoulders", difficulty="Beginner", alternatives=["Lateral raise", "Landmine press"]),
    ExercisePublic(slug="plank", name="Plank", category="core", equipment="Bodyweight", muscle_group="Core", difficulty="Beginner", alternatives=["Knee plank", "Dead bug"]),
    ExercisePublic(slug="dead-bug", name="Dead bug", category="core", equipment="Bodyweight", muscle_group="Core", difficulty="Beginner", alternatives=["Heel taps", "Bird dog"]),
    ExercisePublic(slug="walking", name="Comfortable walk", category="cardio", equipment="None", muscle_group="Cardiovascular", difficulty="Beginner", alternatives=["Stationary bike", "Easy cycling"]),
]


def _session_public(session: SessionDep, row: WorkoutSession) -> WorkoutSessionPublic:
    sets = session.exec(
        select(WorkoutSet)
        .where(WorkoutSet.session_id == row.id)
        .order_by(WorkoutSet.exercise_slug, WorkoutSet.set_number)
    ).all()
    return WorkoutSessionPublic(
        **row.model_dump(),
        sets=[WorkoutSetPublic.model_validate(item) for item in sets],
        total_volume_kg=round(sum((item.reps or 0) * item.weight_kg for item in sets), 1),
    )


@router.get("/exercises", response_model=list[ExercisePublic])
def list_exercises(
    current_user: CurrentUser,
    search: str | None = Query(default=None, max_length=100),
    category: str | None = None,
) -> list[ExercisePublic]:
    rows = EXERCISES
    if search:
        term = search.strip().casefold()
        rows = [item for item in rows if term in item.name.casefold() or term in item.muscle_group.casefold()]
    if category:
        rows = [item for item in rows if item.category == category]
    return rows


@router.get("/sessions", response_model=Page[WorkoutSessionPublic])
def list_sessions(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(default=20, ge=1, le=100),
) -> Page[WorkoutSessionPublic]:
    rows = session.exec(
        select(WorkoutSession)
        .where(WorkoutSession.user_id == current_user.id)
        .order_by(WorkoutSession.performed_at.desc())
        .limit(limit)
    ).all()
    return Page(data=[_session_public(session, row) for row in rows], count=len(rows))


@router.post("/sessions", response_model=WorkoutSessionPublic, status_code=201)
def create_session(
    *, session: SessionDep, current_user: CurrentUser, payload: WorkoutSessionCreate
) -> WorkoutSessionPublic:
    session_row = WorkoutSession(
        user_id=current_user.id,
        title=payload.title.strip(),
        performed_at=payload.performed_at,
        duration_minutes=payload.duration_minutes,
        notes=payload.notes,
    )
    session.add(session_row)
    session.flush()
    for item in payload.sets:
        session.add(
            WorkoutSet(session_id=session_row.id, **item.model_dump())
        )
    audit.record(
        session=session, user=current_user, entity_type="workout_session",
        entity_id=session_row.id, action="create",
        payload={"set_count": len(payload.sets)},
    )
    session.commit()
    session.refresh(session_row)
    return _session_public(session, session_row)


@router.post("/sessions/import/hevy", response_model=HevyImportResult, status_code=201)
def import_hevy_sessions(
    *, session: SessionDep, current_user: CurrentUser, payload: HevyImportRequest
) -> HevyImportResult:
    imported_count = 0
    duplicate_count = 0

    for item in payload.sessions:
        existing = session.exec(
            select(WorkoutSession).where(
                WorkoutSession.user_id == current_user.id,
                WorkoutSession.source == "hevy",
                WorkoutSession.external_id == item.external_id,
            )
        ).first()
        if existing:
            duplicate_count += 1
            continue

        row = WorkoutSession(
            user_id=current_user.id,
            title=item.title.strip(),
            performed_at=item.performed_at,
            duration_minutes=item.duration_minutes,
            notes=item.notes,
            source="hevy",
            external_id=item.external_id,
        )
        session.add(row)
        session.flush()
        for workout_set in item.sets:
            session.add(WorkoutSet(session_id=row.id, **workout_set.model_dump()))
        audit.record(
            session=session,
            user=current_user,
            entity_type="workout_session",
            entity_id=row.id,
            action="import",
            payload={"source": "hevy", "set_count": len(item.sets)},
        )
        imported_count += 1

    session.commit()
    return HevyImportResult(
        imported_count=imported_count,
        duplicate_count=duplicate_count,
    )


@router.get("/sessions/{session_id}", response_model=WorkoutSessionPublic)
def read_session(
    session_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> WorkoutSessionPublic:
    row = owned(session, WorkoutSession, session_id, current_user)
    return _session_public(session, row)
