# Personal OS

A private, single-owner personal development platform: identity, eight life
dimensions, goals, habits, journal, projects, reviews and an evidence-bound AI
coach.

The system is a modular monolith. One backend, one database, one frontend.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui |
| Backend | FastAPI, Pydantic v2, SQLModel |
| Database | PostgreSQL 16, Alembic migrations |
| AI | Provider-independent adapter (OpenAI-compatible API) |
| Tests | Pytest (backend), Vitest + Testing Library (frontend) |
| Deployment | Docker Compose |

## Quick start (Docker)

```bash
cp .env.example .env          # set SECRET_KEY, POSTGRES_PASSWORD, FIRST_SUPERUSER_PASSWORD
docker compose up -d --build
open http://localhost:8080
```

The backend container applies migrations and seeds the eight life dimensions
plus the single owner account on start.

## Local development

Prerequisites: Python 3.12+, [uv](https://docs.astral.sh/uv/), Node 22+,
PostgreSQL 16.

```bash
# database
docker run -d --name personal-os-db -p 5433:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=personal_os postgres:16

cd backend
uv sync
uv run alembic upgrade head
uv run python -m app.initial_data
uv run uvicorn app.main:app --reload --port 8000

cd ../frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to :8000
```

Default development credentials come from `backend/app/core/config.py`
(`owner@personal-os.dev`). Production refuses to start with `changethis`
secrets.

## Tests

```bash
make test            # backend + frontend
make test-backend    # pytest, uses the *_test database
make test-frontend   # vitest
make lint            # ruff + tsc
```

The backend suite creates and drops its own schema on `personal_os_test`, runs
the real Alembic migration, and refuses to run against a database whose name
does not end in `_test`.

## Layout

```
backend/app
  api/routes      HTTP endpoints, one module per domain
  models          SQLModel tables
  schemas         request/response contracts
  services        domain logic (habits, analytics, reviews, export, audit)
  ai              provider adapter, context builder, coach, prompts
  alembic         migrations
frontend/src
  features        one folder per product module
  components      layout shell and reusable UI
  lib             API client and formatting
docs              PRD, architecture, data model, API, roadmap, security
```

## Privacy

* No public registration. One owner account, provisioned from configuration.
* AI is disabled by default and every module works without it.
* Journal content is never sent to a model unless both the entry and the
  settings allow it.
* Full JSON export of your records, including the audit trail.

See `docs/SECURITY.md`.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/PRD.md](docs/PRD.md) | Product requirements and acceptance criteria |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Structure, boundaries, decisions |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Tables and relationships |
| [docs/API_SPEC.md](docs/API_SPEC.md) | Endpoint reference |
| [docs/AI_BEHAVIOUR.md](docs/AI_BEHAVIOUR.md) | Coaching contract and evidence rules |
| [docs/SECURITY.md](docs/SECURITY.md) | Privacy, secrets, backups |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases and current status |
| [REUSE_REGISTRY.md](REUSE_REGISTRY.md) | Every external component adopted |
