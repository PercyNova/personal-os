# Reuse registry

Every external component adopted into this repository, with its origin and the
changes made. Anything not listed here was written for Personal OS.

## Adopted

| Component | Source | Licence | What was used | Changes | Location |
| --- | --- | --- | --- | --- | --- |
| Backend project skeleton, settings, security, session wiring | [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) | MIT | `config.py`, `db.py`, `security.py`, `initial_data.py`, dependency layout, test conventions | Rewritten for SQLModel models, single-owner provisioning, no public registration, AI settings | `backend/app/core/`, `backend/app/api/deps.py`, `backend/tests/conftest.py` |
| Alembic wiring | fastapi/full-stack-fastapi-template | MIT | `alembic.ini` and `env.py` structure | Points at `SQLModel.metadata`, imports `app.models` for autogenerate | `backend/alembic.ini`, `backend/app/alembic/` |
| UI primitives (button, card, input, label, select, dialog, sheet, tabs, tooltip, separator, skeleton, avatar, checkbox, dropdown-menu, badge, sidebar, sonner) | [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin) (shadcn/ui registry) | MIT | Component source and design tokens | Palette replaced with a graphite/teal system; dark theme made primary; unused demo components removed | `frontend/src/components/ui/` |
| Theme provider and mobile hook | satnaing/shadcn-admin | MIT | `theme-provider.tsx`, `useMobile` | Unchanged behaviour | `frontend/src/components/theme-provider.tsx`, `frontend/src/hooks/` |
| Application shell pattern (sidebar provider, inset layout, collapsible icon rail) | satnaing/shadcn-admin | MIT | Layout composition | Navigation replaced with Personal OS modules; user block wired to the real auth context | `frontend/src/components/layout/` |
| Agent skills: code-review, code-simplifier, docker, frontend-design, npm, security, uv | [OpenHands/extensions](https://github.com/OpenHands/extensions) | MIT | Skill definitions | Unmodified | `.agents/skills/` |

## Evaluated and not adopted

| Repository | Licence | Reason |
| --- | --- | --- |
| [teacupweb/habiterr](https://github.com/teacupweb/habiterr) | No licence file | Cannot legally copy code. Used only as a design reference for streak and heatmap presentation. The consistency model here is deliberately different: skipped occurrences are neutral. |
| [shadcndashboard/shadcndashboard](https://github.com/shadcndashboard/shadcndashboard) | MIT | Notes/blog demo did not justify a second dashboard architecture; the journal editor was implemented directly. |

## Deliberate deviations

| Decision | Reason |
| --- | --- |
| No Prisma / Next.js | The approved stack is FastAPI + Vite. Adding a second ORM or framework would create competing architectures. |
| No separate analytics library | Progress views use Recharts only for the weekly consistency chart; all other indicators are plain tables so they stay readable and testable. |
| In-house `Progress` component | Avoids an extra Radix dependency for a single visual element. |
