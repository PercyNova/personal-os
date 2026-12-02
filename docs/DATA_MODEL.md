# Data model

PostgreSQL is the source of truth (AD-002). Every table has a UUID primary key,
`created_at` and `updated_at` (UTC). Personal tables carry `user_id`; the current
deployment has one user, but ownership is enforced everywhere so multi-user
remains possible.

## Catalogue

| Table | Purpose | Key columns |
| --- | --- | --- |
| `life_dimensions` | The eight dimensions | `code` (PHY…PUR), `name`, `description`, `default_categories` (JSON), `position` |
| `dimension_categories` | Per-user subcategories | `user_id`, `dimension_id`, `name` |

`life_dimensions` is global reference data, seeded once by `app.initial_data`.

## Identity

| Table | Purpose | Key columns |
| --- | --- | --- |
| `users` | Owner account | `email`, `hashed_password`, `is_active`, `is_superuser` |
| `personal_profiles` | Identity statements and onboarding | `user_id`, `display_name`, `timezone`, `current_identity_statement`, `desired_identity_statement`, `onboarding_step`, `onboarding_completed_at` |
| `identity_attributes` | Strengths, weaknesses, skills, boundaries, limiting behaviours | `category`, `statement`, `source` (user/ai), `confidence`, `verification_status`, `status`, `evidence`, `superseded_by_id` |
| `personal_values` | Ordered values | `name`, `description`, `priority`, `status` |

## Assessment

| Table | Purpose | Key columns |
| --- | --- | --- |
| `assessments` | Baseline and reassessments | `dimension_id`, `category_id`, `assessment_type`, `score`, `unit`, `qualitative_notes`, `period_start`, `period_end`, `source`, `status`, `superseded_by_id`, `supersede_reason` |

Invariants:

* A `numeric` assessment must carry a `unit` (the scale definition).
* Revision never mutates the original: it creates a new row, marks the original
  `superseded` and links `superseded_by_id`. A revision requires a reason.
* `status = confirmed` is the only state used by analytics.

## Execution

| Table | Purpose | Key columns |
| --- | --- | --- |
| `goals` | Outcomes | `dimension_id`, `title`, `goal_type`, `status`, `priority`, `start_date`, `target_date`, `measurement_method`, `baseline_value`, `target_value`, `current_value`, `completion_evidence`, `completed_at` |
| `milestones` | Goal checkpoints | `goal_id`, `title`, `status`, `due_date`, `completed_at`, `position` |
| `habits` | Recurring behaviour | `dimension_id`, `title`, `schedule_type` (daily/weekly/custom), `target_frequency`, `period`, `days_of_week` (JSON), `start_date`, `end_date`, `is_active`, `reminder_time` |
| `habit_logs` | Occurrence records | `habit_id`, `log_date`, `status` (completed/partial/skipped/missed), `value`, `note`, `skip_reason` |
| `habit_goal_links` | Habit supports goal | `habit_id`, `goal_id` |
| `life_projects` | Larger ambitions | `title`, `status`, `start_date`, `target_date`, `resources`, `completed_at` |
| `project_tasks` | Project activities | `project_id`, `title`, `status`, `due_date`, `position` |
| `project_goal_links` | Project advances goal | `project_id`, `goal_id` |

Invariants:

* `(habit_id, log_date)` is unique; logging the same day updates the existing row.
* `log_date` cannot be in the future.
* `status = skipped` requires `skip_reason`.
* Goal `completed` requires non-empty `completion_evidence`.
* Overdue goals keep their status; nothing is auto-failed.

## Reflection

| Table | Purpose | Key columns |
| --- | --- | --- |
| `journal_entries` | Reflections | `entry_date`, `entry_type`, `title`, `content`, `mood`, `prompt_responses` (JSON), `ai_processing_allowed` |
| `journal_entry_dimensions` | Entry ↔ dimension | `entry_id`, `dimension_id` |

`ai_processing_allowed` is per entry and defaults to false. It is necessary but
not sufficient for AI inclusion; the user setting must also allow journal use.

## Knowledge (deferred UI)

| Table | Purpose | Key columns |
| --- | --- | --- |
| `resources` | Books, courses, references | `title`, `resource_type`, `status`, `author`, `source_url`, `dimension_id`, `summary` |
| `resource_notes` | Notes on a resource | `resource_id`, `content`, `page_reference` |

## Intelligence

| Table | Purpose | Key columns |
| --- | --- | --- |
| `ai_interactions` | Coaching runs | `session_id`, `provider`, `model`, `prompt`, `response`, `context_reference` (JSON), `failure_reason` |
| `coaching_recommendations` | Proposals | `interaction_id`, `dimension_id`, `goal_id`, `observation`, `evidence`, `evidence_refs` (JSON), `interpretation`, `recommended_action`, `expected_outcome`, `evaluation_period_days`, `status`, `decided_at`, `decision_note`, `evaluated_at`, `evaluation_outcome` |
| `reviews` | Periodic evaluations | `period_type`, `period_start`, `period_end`, `summary`, `findings` (JSON) |

`evidence_refs` is a JSON array of `{entity_type, entity_id, occurred_on,
summary}`. Each entry was validated against the user's records before the row was
written.

## Governance

| Table | Purpose | Key columns |
| --- | --- | --- |
| `audit_events` | Change trail | `entity_type`, `entity_id`, `action`, `payload` (JSON) |
| `user_settings` | Preferences and AI consent | `ai_mode`, `ai_model`, `allow_journal_ai`, `allow_ai_analysis`, `notification_preferences`, `theme`, `week_starts_on` |

## Relationship summary

```
users 1─1 personal_profiles
users 1─N identity_attributes, personal_values, assessments, goals, habits,
          journal_entries, life_projects, coaching_recommendations, reviews
life_dimensions 1─N assessments, goals, habits, dimension_categories
goals 1─N milestones
goals N─M habits        (habit_goal_links)
goals N─M life_projects (project_goal_links)
life_projects 1─N project_tasks
habits 1─N habit_logs
journal_entries N─M life_dimensions (journal_entry_dimensions)
ai_interactions 1─N coaching_recommendations
```

## Migrations

`backend/app/alembic/versions/9370a7332b3d_initial_schema.py` creates the schema.
Autogenerate with:

```bash
cd backend && uv run alembic revision --autogenerate -m "describe the change"
```

The test suite drops the schema, runs `alembic upgrade head`, and seeds the
catalogue, so migrations are exercised on every test run.
