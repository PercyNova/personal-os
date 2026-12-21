# OpenGym fitness integration

## Decision

Integrate selected OpenGym fitness capabilities as a native Personal OS module.
Do not merge the OpenGym repository history, copy its backend, or run a second
application/database. Personal OS remains a modular monolith: React + FastAPI +
SQLModel + PostgreSQL.

## Why

Personal OS already has authenticated feature modules, a shared API client,
SQLModel persistence, Alembic migrations, audit events, and a common visual
system. OpenGym uses a separate React/Vite application and a Node API with its
own JSON-file persistence and synchronisation model. Combining those runtimes
would duplicate authentication, persistence, deployment, and user experience.

## Integration boundaries

- Frontend: add `frontend/src/features/fitness/` and a protected `/fitness`
  route; use the existing React Query, API client, common components, and
  sidebar navigation patterns.
- Backend: add fitness SQLModel tables, Pydantic schemas, route modules, and
  domain services under the existing `backend/app/` structure.
- Persistence: PostgreSQL is the source of truth. All personal records carry
  `user_id`; all reads and writes enforce ownership and use existing audit
  conventions.
- AI: extend the existing Personal OS coach context and recommendation
  pipeline. Do not introduce OpenGym's separate AI service or provider keys.
- Deployment: keep the current Docker Compose stack and existing auth.

## Feature sequence

1. Exercise catalogue: searchable exercises, movement patterns, equipment,
   target muscles, instructions, and safe attribution/source metadata.
2. Training plans: routines, workout days, exercise order, sets, rep ranges,
   rest targets, and substitutions.
3. Guided session logging: completed sets, reps, load, effort (RPE/RIR), notes,
   rest timer, and session history.
4. Progress: personal records, estimated strength trends, training consistency,
   body-weight/measurement history, and volume trends.
5. Coaching: structured progression suggestions and plan reviews using the
   existing Personal OS coach. Coaching must be conservative, evidence-bound,
   and never silently rewrite a plan.
6. Import: investigate Hevy CSV/export compatibility first; only add direct
   account integration if a supported and permitted API/auth flow exists.

## Product requirements

- Work for home and gym sessions; equipment is optional.
- Allow exercise substitutions when equipment is unavailable.
- Support beginner-friendly routines and gradual progression. Avoid requiring
  sets to absolute failure; effort targets should be configurable.
- Keep the workout flow usable on a phone, even though the initial product is
  the existing responsive web app.
- Do not make the user choose from a large exercise catalogue every session:
  planned routines should drive the workout screen.
- Preserve existing Food Library and other modules without schema or route
  collisions.

## Data model outline

Initial domain entities to validate during implementation:

- Exercise (catalogue/reference data; source and licence metadata included)
- ExerciseAlternative (substitution relationships)
- WorkoutPlan and WorkoutDay
- PlannedExercise (exercise order, sets, rep range, rest, progression rule)
- WorkoutSession (date, duration, status, notes)
- CompletedSet (reps, load, RPE/RIR, warm-up flag, notes)
- BodyMeasurement (measurement type, value, unit, recorded date)

Use UUID identifiers and the project's common timestamp/base model. Keep
catalogue/reference data distinct from user-owned plans and session records.
Do not add all of these tables until their relationships and constraints are
confirmed against existing model conventions.

## OpenGym reuse and licensing gate

OpenGym is a useful reference for training workflows and progression logic.
Before copying any source code, catalogue text, diagrams, or media, review the
exact upstream licence and notices for that material. The repository README
identifies the application code as GNU AGPL-3.0 and explicitly warns that
exercise media has separate terms. AGPL obligations may apply when a modified
version is made available as a network service; obtain a licensing review
before incorporating AGPL code into a differently licensed or private
deployment. Prefer independently implementing the domain behaviour and using
only assets/data with clearly compatible licences. Do not copy exercise images
or animations without separate permission.

## Acceptance criteria

- Existing login, Food Library, and all current routes continue to work.
- Fitness data is persisted in the existing PostgreSQL database and scoped to
  the authenticated user.
- Alembic migration upgrades and downgrades cleanly.
- Backend tests cover ownership, validation, and workout calculations.
- Frontend tests cover plan editing, logging, and empty/error states.
- No second API server, authentication system, or database is introduced.
- No third-party image/media is included until its rights are verified.

## Reference

- https://github.com/alexpcosta/opengym
- https://github.com/alexpcosta/opengym/blob/main/LICENSE
- https://github.com/alexpcosta/opengym/blob/main/NOTICE.md
