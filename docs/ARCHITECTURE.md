# Architecture

## Shape

Modular monolith: one FastAPI application, one PostgreSQL database, one React
single-page application. Modules are separated by package boundaries, not network
calls.

```
React SPA ──HTTP/JSON──▶ FastAPI (/api/v1) ──SQLModel──▶ PostgreSQL
                              │
                              └──▶ AI adapter ──▶ local or cloud model
```

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Presentation | `frontend/src` | Routing, forms, data fetching, visual language |
| HTTP | `backend/app/api` | Auth, validation, ownership, status codes |
| Domain | `backend/app/services` | Habits, analytics, reviews, export, audit |
| Persistence | `backend/app/models` | SQLModel tables and constraints |
| Intelligence | `backend/app/ai` | Context building, prompting, provider calls, evidence validation |

Routes stay thin: they resolve the current user, delegate to a service or a small
query, and map results into response schemas.

## Module boundaries

| Module | Backend | Frontend |
| --- | --- | --- |
| Identity | `api/routes/identity.py`, `profile.py` | `features/identity` |
| Dimensions | `api/routes/dimensions.py` | `features/dimensions` |
| Goals | `api/routes/goals.py` | `features/goals` |
| Habits | `api/routes/habits.py`, `services/habits.py` | `features/habits` |
| Journal | `api/routes/journal.py` | `features/journal` |
| Coach | `api/routes/coach.py`, `ai/*` | `features/coach` |
| Analytics | `api/routes/analytics.py`, `services/analytics.py` | `features/analytics` |
| Projects | `api/routes/projects.py` | `features/projects` |
| Reviews | `api/routes/reviews.py`, `services/reviews.py` | `features/reviews` |
| Knowledge | `api/routes/resources.py` | deferred |

Cross-module reads are allowed (analytics reads habits and goals); cross-module
writes go through the owning module's service.

## Request lifecycle

1. `SessionDep` opens a SQLModel session.
2. `CurrentUser` resolves the bearer token to a user; missing or invalid tokens
   yield 401 before any domain logic runs.
3. The route loads the entity with `owned(session, Model, id, user)`, which
   returns 404 for another user's record so ownership never leaks existence.
4. Domain validation raises HTTP errors with a specific message.
5. Mutations commit, then `record_event()` appends an audit row.
6. The response is serialised through a Pydantic schema.

## Habit consistency model

`expected_dates()` expands a habit's schedule over a window, clipped to its start
and end dates. Daily, weekly (one occurrence per week) and custom weekday
schedules are supported.

`compute_stats()` classifies each expected date:

* completed — full credit
* partial — half credit
* skipped — excluded from the denominator
* missed — zero credit

```
adherence = (completed + 0.5 × partial) / (expected − skipped) × 100
```

Streaks count backwards from the most recent expected date, tolerate skips, and
reset on a miss. This is deliberately not "miss one day, lose everything".

## AI pipeline

```
settings (mode, allow_journal_ai)
        │
context builder ──▶ authorised snapshot (dimensions, goals, habits, stats,
        │            pending recommendations, journal only if allowed)
prompt + JSON contract
        │
provider adapter (OpenAI-compatible /v1/chat/completions)
        │
parser ──▶ evidence validation ──▶ Recommendation rows (status = proposed)
```

Validation rules:

* Each proposal must cite at least one reference.
* A reference must resolve to a record owned by the user and present in the
  context snapshot. Unknown references cause the whole proposal to be discarded.
* Dimension codes are resolved to ids; unknown codes are ignored.
* Unparseable model output saves nothing and returns a readable message.
* `AI_MODE=disabled` short-circuits before any provider call.

## Decisions

| ID | Decision | Consequence |
| --- | --- | --- |
| AD-001 | Modular monolith | Single deployable, clear internal boundaries |
| AD-002 | PostgreSQL is the source of truth | Conversation history is never the only record |
| AD-003 | Provider-independent AI | Any OpenAI-compatible endpoint works |
| AD-004 | Evidence-based intelligence | Recommendations cite record ids and dates |
| AD-005 | Private-first deployment | No registration, single owner, env secrets |
| AD-006 | API-first | A future mobile client reuses the same API |

## Frontend architecture

* Vite + React 19, TanStack Query for server state, React Router for navigation.
* `components/ui` holds vendored shadcn primitives; `components/common.tsx`
  holds product-level building blocks (page header, section card, stat card,
  empty state, status badge).
* `features/<module>/<module>-page.tsx` owns its queries and mutations.
* The access token lives in `localStorage`; a 401 response clears it and redirects
  to `/login`.
* Design tokens are defined once in `src/index.css`; dark is the primary theme.

## Known gaps

* Background jobs (scheduled reviews, notifications) are not implemented; reviews
  are generated on request.
* Knowledge-centre endpoints exist; the UI is deferred.
* Rate limiting on sensitive endpoints belongs at the reverse proxy, not in the
  application.
