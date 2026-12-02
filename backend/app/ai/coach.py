import json
import uuid

from sqlmodel import Session, select

from app.ai.base import AIUnavailableError
from app.ai.context import build_coach_context
from app.ai.prompts import SYSTEM_PROMPT, build_user_prompt
from app.ai.providers import build_provider
from app.core.config import settings as app_settings
from app.models import AIInteraction, CoachingRecommendation, LifeDimension, User
from app.models.enums import RecommendationStatus
from app.schemas.coach import CoachRequest
from app.services import settings as settings_service

REQUIRED_TEXT_FIELDS = (
    "observation",
    "evidence",
    "interpretation",
    "recommended_action",
    "expected_outcome",
)


def _parse_recommendations(raw: str) -> list[dict]:
    data = json.loads(raw)
    if isinstance(data, list):
        return data
    return data.get("recommendations", [])


def _clean(
    item: dict, context, dimension_by_code: dict[str, uuid.UUID]
) -> dict | None:
    if not all(isinstance(item.get(key), str) and item[key].strip() for key in REQUIRED_TEXT_FIELDS):
        return None

    refs = []
    for ref in item.get("evidence_refs") or []:
        if not isinstance(ref, dict):
            continue
        key = (str(ref.get("entity_type", "")), str(ref.get("entity_id", "")))
        known = context.evidence.get(key)
        if known:
            refs.append(known)
    if not refs:
        # No verifiable evidence means the proposal is discarded, not softened.
        return None

    try:
        period = int(item.get("evaluation_period_days", 14))
    except (TypeError, ValueError):
        period = 14

    return {
        "observation": item["observation"].strip(),
        "evidence": item["evidence"].strip(),
        "evidence_refs": refs,
        "interpretation": item["interpretation"].strip(),
        "recommended_action": item["recommended_action"].strip(),
        "expected_outcome": item["expected_outcome"].strip(),
        "evaluation_period_days": min(max(period, 1), 365),
        "dimension_id": dimension_by_code.get(str(item.get("dimension_code", ""))),
    }


def run_coaching(
    session: Session, user: User, request: CoachRequest, provider=None
) -> dict:
    user_settings = settings_service.get_or_create(session, user)
    mode = user_settings.ai_mode
    if provider is None:
        provider = build_provider(app_settings, mode=mode) if mode != "disabled" else None

    if provider is None or not user_settings.allow_ai_analysis:
        return {
            "interaction_id": None,
            "provider": app_settings.AI_PROVIDER,
            "model": user_settings.ai_model or app_settings.AI_MODEL,
            "ai_mode": mode,
            "available": False,
            "message": (
                "AI coaching is disabled. Enable a provider in Settings to request "
                "recommendations. Every other module keeps working without it."
            ),
            "recommendations": [],
        }

    context = build_coach_context(session, user, request, app_settings)
    prompt = build_user_prompt(context.payload)

    interaction = AIInteraction(
        user_id=user.id,
        provider=provider.name,
        model=provider.model,
        prompt=prompt,
        response="",
        context_reference={
            "entity_types": sorted({key[0] for key in context.evidence}),
            "includes_journal": context.includes_journal,
            "focus": request.focus,
        },
    )
    session.add(interaction)
    session.commit()
    session.refresh(interaction)

    try:
        raw = provider.complete(system=SYSTEM_PROMPT, prompt=prompt)
    except AIUnavailableError as exc:
        interaction.failure_reason = str(exc)
        session.add(interaction)
        session.commit()
        return {
            "interaction_id": interaction.id,
            "provider": provider.name,
            "model": provider.model,
            "ai_mode": mode,
            "available": False,
            "message": "The AI provider did not answer. Nothing was changed.",
            "recommendations": [],
        }

    interaction.response = raw
    session.add(interaction)

    try:
        parsed = _parse_recommendations(raw)
    except (json.JSONDecodeError, AttributeError):
        interaction.failure_reason = "invalid_json"
        session.commit()
        return {
            "interaction_id": interaction.id,
            "provider": provider.name,
            "model": provider.model,
            "ai_mode": mode,
            "available": True,
            "message": "The model returned an unreadable response. Nothing was saved.",
            "recommendations": [],
        }

    dimensions = session.exec(select(LifeDimension)).all()
    dimension_by_code = {row.code: row.id for row in dimensions}

    saved = []
    discarded = 0
    for item in parsed[: request.max_recommendations]:
        cleaned = _clean(item, context, dimension_by_code)
        if cleaned is None:
            discarded += 1
            continue
        recommendation = CoachingRecommendation(
            user_id=user.id,
            interaction_id=interaction.id,
            status=RecommendationStatus.PROPOSED,
            **cleaned,
        )
        session.add(recommendation)
        saved.append(recommendation)

    session.commit()
    for row in saved:
        session.refresh(row)

    message = f"{len(saved)} recommendation(s) proposed."
    if discarded:
        message += (
            f" {discarded} discarded because they could not be tied to a real record."
        )
    if not saved:
        message += " There may not be enough recorded evidence yet."

    return {
        "interaction_id": interaction.id,
        "provider": provider.name,
        "model": provider.model,
        "ai_mode": mode,
        "available": True,
        "message": message,
        "recommendations": saved,
    }
