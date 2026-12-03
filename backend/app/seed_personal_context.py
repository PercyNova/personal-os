"""Import a cautious first-pass personal context for the configured owner.

All imported identity attributes remain unverified until the owner reviews them.
This script does not create goals, habits, assessments, values or commitments.
It is safe to run more than once.
"""

import logging
from datetime import date

from sqlmodel import Session, select

from app.core.config import settings
from app.core.db import engine
from app.models import IdentityAttribute, JournalEntry, PersonalProfile, User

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
    (
        "emerging",
        "Has identified a gap between understanding personal problems and taking action to change them.",
        "Reflected directly in a 24 September 2026 conversation; dated observation, not a permanent trait.",
    ),
    (
        "emerging",
        "Has expressed a desire to build discipline around doing what matters, rather than depending on motivation.",
        "Reflected directly in a 24 September 2026 conversation; owner review required.",
    ),
    (
        "emerging",
        "Has described allowing a difficult emotional day to be felt without treating it as representative of life as a whole.",
        "Reflected in a 5 November 2026 conversation; owner review required.",
    ),
    (
        "emerging",
        "Has said that talking and listening can make loneliness feel less heavy.",
        "Reflected directly in a 5 November 2026 conversation; owner review required.",
    ),
]


# Concise reconstructions of earlier conversations, not verbatim diary entries.
SEED_REFLECTIONS = [
    {
        "entry_date": "2026-09-24",
        "entry_type": "free_writing",
        "title": "Self-awareness and the gap between insight and action",
        "content": (
            "In a conversation on 24 September 2026, the owner reflected that "
            "being highly self-aware does not, by itself, change the situation "
            "a person remains in. They said that over the previous month or two, "
            "after opening up about personal matters, they had noticed they were "
            "still sitting in the same place. They described the realization "
            "with the words: 'I realized that I am in a burning house and I just "
            "carried on sitting there.' The reflection concerned the gap between "
            "recognizing that something is wrong and taking action to address it "
            "or leave the situation. This is a historical reflection, not a "
            "diagnosis or a claim that the pattern is permanent."
        ),
        "source_quotes": [
            "high self-awareness does not kind of mitigate the fact that you are still in that place",
            "I realized that I am in a burning house and I just carried on sitting there",
        ],
    },
    {
        "entry_date": "2026-09-24",
        "entry_type": "lesson",
        "title": "Choosing discipline over waiting for motivation",
        "content": (
            "On 24 September 2026, the owner asked to rethink their approach "
            "around discipline rather than motivation. They wanted to become "
            "accustomed to doing what is needed to achieve their goals, instead "
            "of depending on feeling motivated first. They also wanted a short, "
            "visible reminder that could help keep this intention present."
        ),
        "source_quotes": ["discipline—not motivation-driven"],
    },
    {
        "entry_date": "2026-09-24",
        "entry_type": "free_writing",
        "title": "Self-image and wanting genuine confidence",
        "content": (
            "Earlier personal reflections described dissatisfaction with "
            "appearance and discomfort with body image. The owner described "
            "their confidence as feeling 'fake' and expressed a wish to care "
            "for their body, feel more comfortable in it, and develop confidence "
            "that feels genuine rather than performed. This entry intentionally "
            "does not import measurements, weight figures, or medical details. "
            "It is reconstructed from prior conversation context and should "
            "be reviewed by the owner."
        ),
        "source_quotes": ["fake"],
    },
    {
        "entry_date": "2026-11-05",
        "entry_type": "emotional_checkin",
        "title": "Loneliness, blue days, and not letting one day define everything",
        "content": (
            "On 5 November 2026, the owner described how they respond when "
            "feeling lonely or having a 'blue day.' They use a 90-day paper "
            "tracker and mark difficult days, while reminding themselves that "
            "one day does not determine the whole picture. They said they feel "
            "the emotion for around ten minutes and then carry on. They also "
            "said that talking and listening can make loneliness feel less "
            "heavy. This records the strategy they described, not an assumption "
            "that difficult feelings should always be suppressed or passed over."
        ),
        "source_quotes": [
            "when I feel like that (loneliness and/or a day blue day)",
            "one day doesn’t matter",
        ],
    },
    {
        "entry_date": "2026-11-05",
        "entry_type": "lesson",
        "title": "Showing care through small daily conversations",
        "content": (
            "On 5 November 2026, the owner discussed supporting a friend by "
            "checking in near the end of the day and asking what they enjoyed "
            "or what made them happy. They wanted the wording to feel warm and "
            "intimate. This is an example of the kind of everyday connection "
            "and care they wanted to offer someone."
        ),
        "source_quotes": [],
    },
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

        reflections_added = 0
        reflections_existing = 0
        for reflection in SEED_REFLECTIONS:
            entry_date = date.fromisoformat(reflection["entry_date"])
            match = session.exec(
                select(JournalEntry).where(
                    JournalEntry.user_id == owner.id,
                    JournalEntry.entry_date == entry_date,
                    JournalEntry.title == reflection["title"],
                )
            ).first()
            if match:
                reflections_existing += 1
                continue

            session.add(
                JournalEntry(
                    user_id=owner.id,
                    entry_date=entry_date,
                    entry_type=reflection["entry_type"],
                    title=reflection["title"],
                    content=reflection["content"],
                    mood=None,
                    prompt_responses={
                        "source": "prior_chat_conversation",
                        "reconstruction": True,
                        "verbatim_transcript": False,
                        "source_date": reflection["entry_date"],
                        "source_quotes": reflection["source_quotes"],
                        "review_note": (
                            "Reconstructed from prior conversation context. "
                            "Review and edit before treating as a complete record."
                        ),
                    },
                    ai_processing_allowed=False,
                )
            )
            reflections_added += 1

        session.commit()

    print(
        f"Personal context import complete: {added} attributes added, "
        f"{existing} matching attributes already existed; "
        f"{reflections_added} historical reflections added, "
        f"{reflections_existing} already existed. "
        "Attributes remain unverified and journal entries have AI processing disabled."
    )


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    main()
