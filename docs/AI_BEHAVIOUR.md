# AI behaviour

The Growth Companion is a strict, evidence-bound coach. It proposes; the owner
decides. This document is the contract between the prompt, the service and the
UI.

## What the model may read

Built by `app/ai/context.py` for the authenticated user only:

| Source | Included | Notes |
| --- | --- | --- |
| Identity statements and confirmed attributes | Always | Marked as user-confirmed |
| Life dimensions and latest confirmed assessment | Always | Score plus scale |
| Active goals and milestones | Always | Status and dates |
| Habits with 28-day consistency | Always | Expected, completed, skipped, adherence, streaks |
| Pending recommendations | Always | To avoid repeating proposals |
| Journal entries | Only if `allow_journal_ai` and the entry allows it | Summaries, not full text |
| AI interactions | Not sent | Retained for audit only |

`GET /coach/context-preview` returns the counts of everything that would be sent,
so the owner can inspect the scope before running a pass.

## What the model must return

JSON only, matching the contract in `app/ai/prompts.py`:

```json
{
  "recommendations": [
    {
      "observation": "string",
      "evidence": "string",
      "evidence_refs": [
        {"entity_type": "habit", "entity_id": "uuid", "summary": "string"}
      ],
      "interpretation": "string",
      "recommended_action": "string",
      "expected_outcome": "string",
      "evaluation_period_days": 7,
      "dimension_code": "INT"
    }
  ]
}
```

Rules encoded in the system prompt:

1. Never invent activities, assessments, measurements or dates.
2. Reference only records present in the supplied context, by id.
3. Separate observation (what the data shows), evidence (the specific records),
   and interpretation (a hypothesis).
4. One recommendation must be a single, evaluable action.
5. Prefer reducing scope over adding obligations when adherence is failing.
6. Refuse to diagnose medical or psychological conditions.

## Validation in the service

`app/ai/coach.py` does not trust the model:

| Condition | Result |
| --- | --- |
| No references | Proposal discarded |
| Reference id not in the context snapshot | Proposal discarded, message notes the count |
| Unknown `dimension_code` | Dimension link dropped, proposal kept |
| Response is not JSON, or has no `recommendations` array | Nothing saved; message says the output was unreadable |
| Provider error or timeout | `ai_interactions.failure_reason` records it; API returns a readable message |
| `AI_MODE=disabled` or `allow_ai_analysis=false` | No provider call; `available: false` |

Discarded proposals are never partially persisted. This is what makes AC-10 and
AC-11 testable rather than aspirational.

## Decision state machine

```
proposed ──▶ accepted ──▶ scheduled ──▶ in_progress ──▶ evaluated
    │            │             │
    ├─▶ rejected └─▶ deferred  └─▶ cancelled
    └─▶ expired
```

* `accepted`, `rejected`, `deferred` require a decision and record
  `decided_at`. Rejection requires a note explaining why.
* `evaluated` requires an outcome and can only be reached from `in_progress`.
* Any other transition returns 409.
* The coach never moves a recommendation past `proposed` itself.

## Tone

Direct, specific and unsentimental. It does not flatter, moralise or use
motivational language. It states what the records show, offers one interpretation,
and proposes one testable action. When the evidence is thin it says so instead of
inventing a pattern.

## Failure behaviour

AI is an enhancement, not a dependency. With the provider unreachable:

* Habits, goals, journal, projects, reviews, analytics and export work normally.
* The coach page explains that AI is unavailable and why.
* No data is lost; a failed run is recorded as an `ai_interaction` with a failure
  reason so the owner can see what was attempted.

## Prompt changes

Prompts live in `app/ai/prompts.py`. Any change to the output contract must update,
in the same commit:

1. `app/ai/prompts.py`
2. the parser and validators in `app/ai/coach.py`
3. `backend/tests/test_coach.py`
4. this document
