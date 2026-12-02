# Roadmap and status

Eight phases, delivered in order. Status reflects the current repository, not
intent.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 — Specification and foundations | Requirements, repository, conventions, schema, API contracts, design system | Complete |
| 1 — Core infrastructure | React shell, FastAPI, PostgreSQL, auth, migrations, settings, backups | Complete (backup automation is operational, not in-app) |
| 2 — Personal foundation | Onboarding, profile, identity centre, eight dimensions, baseline assessments | Complete |
| 3 — Execution engine | Goals, milestones, habits, daily check-in, journal, projects | Complete |
| 4 — AI integration | Provider adapter, context retrieval, coach, evidence references, approval workflow | Complete; no cloud provider is configured by default |
| 5 — Intelligence and analytics | Progress dashboard, habit and goal analysis, weekly/monthly reviews | Complete at foundation level; trend depth grows with data |
| 6 — Testing and hardening | Automated tests, security review, integrity tests, backup restoration | In progress |
| 7 — Personal deployment and iteration | Private deployment, real usage, refinement, mobile experience | Next |

## What exists

**Backend** — 81 documented operations across 18 tags, 24 tables, one migration,
48 tests. Authentication, ownership enforcement, audit trail, habit consistency
engine, analytics, deterministic reviews, JSON export, AI adapter with evidence
validation.

**Frontend** — 11 authenticated pages plus login and an eight-step resumable
onboarding wizard, 14 tests, responsive shell with collapsible sidebar and
dark/light themes.

**Deployment** — Docker Compose with PostgreSQL, backend and an nginx frontend
that proxies `/api`.

## Phase 6 remaining work

1. **Backup verification** — script a `pg_dump`/restore cycle and record the
   result. Until it is executed on the target host, AC-15 stays open.
2. **Security review** — confirm HTTPS termination, rate limiting on
   `/login/access-token`, and secret rotation procedure.
3. **Accessibility pass** — keyboard traversal of the sidebar, dialogs and forms;
   contrast check on the dark palette.
4. **Data-integrity tests** — concurrent habit logging, cascade behaviour on
   delete, export completeness against a populated database.
5. **AI failure tests** — provider timeout, malformed JSON, oversized context.

## Phase 7 candidates

* Daily check-in flow that combines habits, mood and journal in one screen.
* Notifications and scheduled review reminders.
* Knowledge centre UI (endpoints exist).
* Multi-user readiness: invitation flow, per-user AI settings.
* Mobile-first layout refinements and an installable PWA.

## Deliberately deferred

* Knowledge graph and semantic search over notes.
* Wearable and calendar integrations.
* Voice coaching.
* Multi-tenant billing and sharing.

Each of these adds surface area without strengthening the identity → behaviour →
evidence loop, which is the product's reason to exist.
