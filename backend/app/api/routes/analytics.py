from datetime import date, timedelta

from fastapi import APIRouter

from app.api.deps import CurrentUser, SessionDep
from app.schemas.analytics import DashboardSummary, ProgressReport
from app.services import analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/dashboard", response_model=DashboardSummary)
def dashboard(
    session: SessionDep,
    current_user: CurrentUser,
    as_of: date | None = None,
) -> DashboardSummary:
    return DashboardSummary(
        **analytics.dashboard(session, current_user, as_of or date.today())
    )


@router.get("/progress", response_model=ProgressReport)
def progress(
    session: SessionDep,
    current_user: CurrentUser,
    start: date | None = None,
    end: date | None = None,
) -> ProgressReport:
    end = end or date.today()
    start = start or end - timedelta(days=27)
    return ProgressReport(
        **analytics.progress_report(session, current_user, start, end)
    )
