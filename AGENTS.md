# AGENTS.md

Instructions for any agent working in this repository.

## What this project is

Personal OS is a private, single-owner personal development application. It is
not a social product and not a generic habit tracker. The differentiator is the
relationship between identity, behaviour, capability and outcomes.

Read `docs/PRD.md` and `docs/ARCHITECTURE.md` before changing behaviour.

## Non-negotiable rules

1. One backend (FastAPI), one database (PostgreSQL), one frontend architecture
   (React + Vite + Tailwind + shadcn/ui). Do not add Prisma, Next.js, a second
   auth system or a microservice.
2. Every schema change goes through an Alembic migration. Never edit the
   database by hand.
3. Historical records are not silently rewritten. Assessments are superseded,
   not updated. Journal entries are editable by the owner only.
4. AI output is a proposal, never a commitment. Recommendations move
   `proposed -> accepted -> in_progress -> evaluated` only through explicit
   user action.
5. AI must not invent evidence. Every recommendation references records that
   exist; the service discards unknown references.
6. Journal content is excluded from AI context unless both the settings and the
   individual entry allow it.
7. The application must remain fully usable with `AI_MODE=disabled`.
8. Do not use mock data in place of real persistence.

## Commands

```bash
make test          # backend pytest + frontend vitest
make lint          # ruff + tsc
make migrate       # alembic upgrade head
cd backend && uv run alembic revision --autogenerate -m "message"
```

Backend tests need PostgreSQL on `localhost:5433` with a `personal_os_test`
database; `tests/conftest.py` builds and drops its own schema.

## Conventions

### Backend
* Routes: `app/api/routes/<domain>.py`, thin. Business logic lives in
  `app/services/`.
* Every query is scoped to the current user through `owned()` or an explicit
  `user_id` filter.
* Pydantic schemas are the contract. Never return ORM objects directly.
* Use `SessionDep` and `CurrentUser` from `app/api/deps.py`.
* Record meaningful changes with `record_event()` so the audit trail stays
  useful.

### Frontend
* One folder per feature in `src/features/<module>/`.
* Data fetching with TanStack Query; every mutation invalidates the queries it
  affects.
* Reuse `src/components/common.tsx` for page headers, cards, empty states and
  status badges. Do not introduce a second component library.
* Accessibility: labels on inputs, `aria-*` on custom controls, keyboard
  reachable actions.

## Reuse policy

Before writing infrastructure, check `REUSE_REGISTRY.md`. If you adopt code from
another repository, record: source URL, licence, what changed, and where it
lives. Do not copy code from repositories without a licence file (for example
`teacupweb/habiterr`); use them as design reference only.

## Definition of done

A feature is done when persistence, validation, error handling, ownership
checks and tests exist, and `make test` and `make lint` pass.
