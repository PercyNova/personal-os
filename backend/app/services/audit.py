import uuid

from sqlmodel import Session

from app.models import AuditEvent, User


def record(
    *,
    session: Session,
    user: User,
    entity_type: str,
    action: str,
    entity_id: uuid.UUID | None = None,
    payload: dict | None = None,
) -> AuditEvent:
    event = AuditEvent(
        user_id=user.id,
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        payload=payload,
    )
    session.add(event)
    return event
