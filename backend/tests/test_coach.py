import json
import uuid
from datetime import date

from sqlmodel import select

from app.ai.coach import run_coaching
from app.core.config import settings
from app.models import User
from app.schemas.coach import CoachRequest
from app.services import settings as settings_service


class StubProvider:
    name = "stub"
    model = "stub-model"

    def __init__(self, payload):
        self.payload = payload

    def complete(self, *, system: str, prompt: str) -> str:
        assert "Never invent" in system
        return json.dumps(self.payload)


def _enable_ai(session, user):
    row = settings_service.get_or_create(session, user)
    row.ai_mode = "local"
    row.allow_ai_analysis = True
    row.allow_journal_ai = False
    session.add(row)
    session.commit()
    return row


def _user(session) -> User:
    return session.exec(select(User)).first()


def _habit(client, token_headers):
    response = client.post(
        f"{settings.API_V1_STR}/habits",
        headers=token_headers,
        json={
            "title": "Study session",
            "schedule_type": "daily",
            "start_date": str(date.today()),
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _recommendation(habit_id: str) -> dict:
    return {
        "observation": "The study habit has no completion records yet.",
        "evidence": "0 of 1 scheduled occurrences were completed today.",
        "evidence_refs": [{"entity_type": "habit", "entity_id": habit_id}],
        "interpretation": "The schedule may be aspirational rather than planned.",
        "recommended_action": "Attach the study session to an existing daily anchor.",
        "expected_outcome": "At least three logged sessions in the next week.",
        "evaluation_period_days": 7,
        "dimension_code": "INT",
    }


def test_coaching_is_unavailable_when_disabled(client, token_headers):
    client.patch(
        f"{settings.API_V1_STR}/settings",
        headers=token_headers,
        json={"ai_mode": "disabled"},
    )
    response = client.post(
        f"{settings.API_V1_STR}/coach/run", headers=token_headers, json={}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["available"] is False
    assert body["recommendations"] == []


def test_recommendation_with_real_evidence_is_saved(client, token_headers, session):
    user = _user(session)
    _enable_ai(session, user)
    habit = _habit(client, token_headers)

    result = run_coaching(
        session,
        user,
        CoachRequest(),
        provider=StubProvider({"recommendations": [_recommendation(habit["id"])]}),
    )

    assert result["available"] is True
    assert len(result["recommendations"]) == 1
    saved = result["recommendations"][0]
    assert saved.status == "proposed"
    assert saved.evidence_refs[0]["entity_id"] == habit["id"]
    assert saved.dimension_id is not None


def test_hallucinated_evidence_is_discarded(client, token_headers, session):
    user = _user(session)
    _enable_ai(session, user)
    payload = _recommendation(str(uuid.uuid4()))

    result = run_coaching(
        session,
        user,
        CoachRequest(),
        provider=StubProvider({"recommendations": [payload]}),
    )

    assert result["available"] is True
    assert result["recommendations"] == []
    assert "discarded" in result["message"]


def test_unreadable_model_output_saves_nothing(client, token_headers, session):
    user = _user(session)
    _enable_ai(session, user)

    class BrokenProvider:
        name = "broken"
        model = "broken-model"

        def complete(self, *, system: str, prompt: str) -> str:
            return "I think you should try harder."

    result = run_coaching(
        session, user, CoachRequest(), provider=BrokenProvider()
    )
    assert result["recommendations"] == []
    assert "unreadable" in result["message"]


def test_decision_workflow_requires_user_action(client, token_headers, session):
    user = _user(session)
    _enable_ai(session, user)
    habit = _habit(client, token_headers)
    result = run_coaching(
        session,
        user,
        CoachRequest(),
        provider=StubProvider({"recommendations": [_recommendation(habit["id"])]}),
    )
    recommendation_id = str(result["recommendations"][0].id)

    # A proposal cannot jump straight to evaluated.
    invalid = client.patch(
        f"{settings.API_V1_STR}/recommendations/{recommendation_id}/decision",
        headers=token_headers,
        json={"status": "evaluated"},
    )
    assert invalid.status_code == 409

    accepted = client.patch(
        f"{settings.API_V1_STR}/recommendations/{recommendation_id}/decision",
        headers=token_headers,
        json={"status": "accepted", "note": "Worth trying for one week"},
    )
    assert accepted.status_code == 200
    assert accepted.json()["decided_at"] is not None

    for status in ("in_progress",):
        response = client.patch(
            f"{settings.API_V1_STR}/recommendations/{recommendation_id}/decision",
            headers=token_headers,
            json={"status": status},
        )
        assert response.status_code == 200

    evaluated = client.patch(
        f"{settings.API_V1_STR}/recommendations/{recommendation_id}/evaluate",
        headers=token_headers,
        json={"outcome": "Three sessions logged; schedule held."},
    )
    assert evaluated.status_code == 200
    assert evaluated.json()["status"] == "evaluated"
    assert evaluated.json()["evaluation_outcome"].startswith("Three sessions")


def test_rejection_requires_a_reason(client, token_headers, session):
    user = _user(session)
    _enable_ai(session, user)
    habit = _habit(client, token_headers)
    result = run_coaching(
        session,
        user,
        CoachRequest(),
        provider=StubProvider({"recommendations": [_recommendation(habit["id"])]}),
    )
    recommendation_id = str(result["recommendations"][0].id)
    response = client.patch(
        f"{settings.API_V1_STR}/recommendations/{recommendation_id}/decision",
        headers=token_headers,
        json={"status": "rejected"},
    )
    assert response.status_code == 400
