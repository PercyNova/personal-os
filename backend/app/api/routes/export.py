import json
from datetime import UTC, datetime

from fastapi import APIRouter
from fastapi.responses import Response

from app.api.deps import CurrentUser, SessionDep
from app.services import audit
from app.services.export import export_user_data

router = APIRouter(prefix="/export", tags=["export"])


@router.get("")
def export_data(session: SessionDep, current_user: CurrentUser) -> Response:
    payload = export_user_data(session, current_user)
    audit.record(
        session=session,
        user=current_user,
        entity_type="user",
        entity_id=current_user.id,
        action="export",
    )
    session.commit()
    filename = f"personal-os-export-{datetime.now(UTC).date().isoformat()}.json"
    return Response(
        content=json.dumps(payload, indent=2, default=str),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
