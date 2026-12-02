from collections.abc import Generator

from sqlmodel import Session, create_engine, select

from app.core.config import settings
from app.models import LifeDimension, User
from app.models.dimensions import DEFAULT_DIMENSIONS
from app.schemas.user import UserCreate
from app.services.users import create_user

engine = create_engine(str(settings.DATABASE_URL), pool_pre_ping=True)


def get_session() -> Generator[Session]:
    with Session(engine) as session:
        yield session


def init_db(session: Session) -> None:
    """Seed the catalogue and the single owner account. Safe to run repeatedly."""
    existing_codes = set(session.exec(select(LifeDimension.code)).all())
    for definition in DEFAULT_DIMENSIONS:
        if definition["code"] not in existing_codes:
            session.add(LifeDimension(**definition))

    owner = session.exec(
        select(User).where(User.email == settings.FIRST_SUPERUSER)
    ).first()
    if not owner:
        create_user(
            session=session,
            user_create=UserCreate(
                email=settings.FIRST_SUPERUSER,
                password=settings.FIRST_SUPERUSER_PASSWORD,
                full_name="Owner",
                is_superuser=True,
            ),
        )
    session.commit()
