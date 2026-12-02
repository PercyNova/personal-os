from sqlmodel import Session, select

from app.core.config import settings as app_settings
from app.models import User, UserSettings


def get_or_create(session: Session, user: User) -> UserSettings:
    row = session.exec(
        select(UserSettings).where(UserSettings.user_id == user.id)
    ).first()
    if row:
        return row
    row = UserSettings(
        user_id=user.id,
        ai_mode=app_settings.AI_MODE,
        ai_model=app_settings.AI_MODEL,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return row
