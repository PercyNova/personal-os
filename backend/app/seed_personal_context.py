"""Import a cautious first-pass personal context for the configured owner.

All imported identity attributes remain unverified until the owner reviews them.
This script does not create goals, habits, assessments, values or commitments.
It is safe to run more than once.
"""

import logging

from sqlmodel import Session, select

from app.core.config import settings
from app.core.db import engine
from app.models import IdentityAttribute, PersonalProfile, User

logger = logging.getLogger(__name__)

SEED_ATTRIBUTES = [
    (
        "skill",
        "Has a diploma-level background in Information Technology.",
        "Previously described education background.",
    ),
    (
        "skill",
        "Has practical work experience in pharmaceutical manufacturing across maintenance systems administration and QA/IT support.",
        "Previously described work responsibilities and role context.",
    ),
    (
        "skill",
        "Has hands-on operational experience with Syspro ERP, Syspro MOM and Fiix CMMS, with limited administrative permissions.",
        "Previously described systems used at work and level of access.",
    ),
    (
        "skill",
        "Has experience supporting maintenance records, quality processes, data integrity and practical workflow improvements.",
        "Previously discussed maintenance, QA and GMP-related workflows.",
    ),
    (
        "interest",
        "Is interested in maintenance systems, ERP/business systems, application support, technical administration and process optimisation.",
        "Repeatedly discussed career interests.",
    ),
    (
        "boundary",
        "Prefers practical technical and systems work over executive-management career paths or a university-first route.",
        "Previously stated career direction and learning preferences.",
    ),
    (
        "ambition",
        "Wants to develop into stronger business-systems and application-support capability.",
        "Working interpretation of stated career interests; owner review required.",
    ),
    (
        "boundary",
        "For local job opportunities, public transport access matters and roles requiring a driver's licence may not be suitable.",
        "Previously stated transport constraint; reconfirm when using for a live job search.",
    ),
    (
        "interest",
        "Prefers practical, step-by-step explanations and implementation guidance for technical work.",
        "Repeatedly demonstrated through technical troubleshooting and project conversations.",
    ),
    (
        "strength",
        "Frequently looks for ways to improve processes, reduce repetitive administration and preserve data integrity.",
        "Working interpretation based on workflow and automation projects; owner review required.",
    ),
    (
        "interest",
        "Is building a private Personal OS for identity development, reflection, goals, habits and evidence-based coaching.",
        "Current Personal OS project brief.",
    ),
    (
        "interest",
        "Has an ongoing interest in local, privacy-conscious AI and knowledge systems for pharmaceutical regulatory and SOP work.",
        "AURA-YP project discussions.",
    ),
    (
        "interest",
        "Has explored building a personal radio experience using Audius and personal listening history.",
        "Personal Radio project discussions.",
    ),
    (
        "interest",
        "Has built a personal television and show-tracking application.",
        "Show-Shelf project discussions.",
    ),
    (
        "interest",
        "Has explored a project finance tracker with approval controls and reporting.",
        "Project Finance Tracker discussions.",
    ),
    (
        "emerging",
        "May be especially motivated by autonomy, competence, practical usefulness and building systems that reduce repetitive work.",
        "Hypothesis inferred from recurring project and career themes; must be confirmed or rejected by the owner.",
    ),
    (
        "emerging",
        "Privacy, local control and careful handling of personal or regulated data may be important guiding preferences.",
        "Hypothesis inferred from repeated privacy and data-integrity requirements; must be confirmed or rejected.",
    ),
    (
        "emerging",
        "May prefer sustainable progress and adaptable systems over short-lived intensity.",
        "Hypothesis inferred from repeated requests for sustainable, maintainable approaches; must be confirmed or rejected.",
    ),
]

def main() -> None:
    with Session(engine) as session:
        owner = session.exec(
            select(User).where(User.email == settings.FIRST_SUPERUSER)
        ).first()
        if owner is None:
            raise RuntimeError(
                "Configured owner account was not found. Run the normal database "
                "initialisation first; no context was imported."
            )

        profile = session.exec(
            select(PersonalProfile).where(PersonalProfile.user_id == owner.id)
        ).first()
        if profile is None:
            profile = PersonalProfile(
                user_id=owner.id,
                timezone="Africa/Johannesburg",
            )
            session.add(profile)
            session.flush()

        added = 0
        existing = 0
        for category, statement, evidence in SEED_ATTRIBUTES:
            match = session.exec(
                select(IdentityAttribute).where(
                    IdentityAttribute.user_id == owner.id,
                    IdentityAttribute.category == category,
                    IdentityAttribute.statement == statement,
                )
            ).first()
            if match:
                existing += 1
                continue
            session.add(
                IdentityAttribute(
                    user_id=owner.id,
                    category=category,
                    statement=statement,
                    description="Imported from the initial personal context seed.",
                    source="ai",
                    confidence=0.65,
                    verification_status="unverified",
                    status="active",
                    evidence=evidence,
                )
            )
            added += 1

        session.commit()

    print(
        f"Personal context import complete: {added} attributes added, "
        f"{existing} matching attributes already existed. "
        "All imported attributes remain unverified."
    )


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    main()
