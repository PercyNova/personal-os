# API specification

Base path: `/api/v1`. Interactive documentation: `/docs`.

All endpoints except `POST /login/access-token` and `GET /utils/health-check`
require a bearer token. Every record is scoped to the authenticated user;
another user's id returns 404 rather than 403, so existence is not disclosed.

List endpoints return `{data: [...], count: n}`. Errors return `{detail: ...}`
with 400 (invalid state), 401 (unauthenticated), 404 (not found or not owned)
or 422 (validation).

## analytics

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/analytics/dashboard` | Dashboard |
| GET | `/api/v1/analytics/progress` | Progress |

## assessments

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/assessments` | Create Assessment |
| POST | `/api/v1/assessments/{assessment_id}/revise` | Revise Assessment |

## auth

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/login/access-token` | Login Access Token |
| GET | `/api/v1/login/session` | Session Info |
| POST | `/api/v1/login/test-token` | Test Token |

## coach

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/coach/context-preview` | Context Preview |
| POST | `/api/v1/coach/run` | Run Coach |

## dimensions

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/dimensions` | List Dimensions |
| POST | `/api/v1/dimensions/categories` | Create Category |
| DELETE | `/api/v1/dimensions/categories/{category_id}` | Delete Category |
| GET | `/api/v1/dimensions/{code}` | Read Dimension |
| GET | `/api/v1/dimensions/{code}/assessments` | List Assessments |
| GET | `/api/v1/dimensions/{code}/categories` | List Categories |

## export

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/export` | Export Data |

## goals

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/goals` | List Goals |
| POST | `/api/v1/goals` | Create Goal |
| GET | `/api/v1/goals/{goal_id}` | Read Goal |
| PATCH | `/api/v1/goals/{goal_id}` | Update Goal |
| DELETE | `/api/v1/goals/{goal_id}` | Delete Goal |
| POST | `/api/v1/goals/{goal_id}/complete` | Complete Goal |
| POST | `/api/v1/goals/{goal_id}/milestones` | Create Milestone |
| PATCH | `/api/v1/milestones/{milestone_id}` | Update Milestone |
| DELETE | `/api/v1/milestones/{milestone_id}` | Delete Milestone |

## habits

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/habits` | List Habits |
| POST | `/api/v1/habits` | Create Habit |
| GET | `/api/v1/habits/today` | Habits Today |
| GET | `/api/v1/habits/{habit_id}` | Read Habit |
| PATCH | `/api/v1/habits/{habit_id}` | Update Habit |
| DELETE | `/api/v1/habits/{habit_id}` | Delete Habit |
| POST | `/api/v1/habits/{habit_id}/goals/{goal_id}` | Link Goal |
| GET | `/api/v1/habits/{habit_id}/logs` | List Logs |
| PUT | `/api/v1/habits/{habit_id}/logs` | Upsert Log |
| DELETE | `/api/v1/habits/{habit_id}/logs/{log_id}` | Delete Log |
| GET | `/api/v1/habits/{habit_id}/stats` | Habit Stats |

## identity

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/identity/attributes` | List Attributes |
| POST | `/api/v1/identity/attributes` | Create Attribute |
| PATCH | `/api/v1/identity/attributes/{attribute_id}` | Update Attribute |
| DELETE | `/api/v1/identity/attributes/{attribute_id}` | Archive Attribute |
| POST | `/api/v1/identity/attributes/{attribute_id}/verify` | Verify Attribute |
| GET | `/api/v1/identity/values` | List Values |
| POST | `/api/v1/identity/values` | Create Value |
| PATCH | `/api/v1/identity/values/{value_id}` | Update Value |
| DELETE | `/api/v1/identity/values/{value_id}` | Delete Value |

## journal

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/journal` | List Entries |
| POST | `/api/v1/journal` | Create Entry |
| GET | `/api/v1/journal/{entry_id}` | Read Entry |
| PATCH | `/api/v1/journal/{entry_id}` | Update Entry |
| DELETE | `/api/v1/journal/{entry_id}` | Delete Entry |

## knowledge

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/resources` | List Resources |
| POST | `/api/v1/resources` | Create Resource |
| PATCH | `/api/v1/resources/{resource_id}` | Update Resource |
| DELETE | `/api/v1/resources/{resource_id}` | Delete Resource |
| GET | `/api/v1/resources/{resource_id}/notes` | List Notes |
| POST | `/api/v1/resources/{resource_id}/notes` | Create Note |

## profile

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/profile` | Read Profile |
| PATCH | `/api/v1/profile` | Update Profile |
| POST | `/api/v1/profile/onboarding/complete` | Complete Onboarding |

## projects

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/projects` | List Projects |
| POST | `/api/v1/projects` | Create Project |
| GET | `/api/v1/projects/{project_id}` | Read Project |
| PATCH | `/api/v1/projects/{project_id}` | Update Project |
| DELETE | `/api/v1/projects/{project_id}` | Delete Project |
| POST | `/api/v1/projects/{project_id}/tasks` | Create Task |
| PATCH | `/api/v1/tasks/{task_id}` | Update Task |
| DELETE | `/api/v1/tasks/{task_id}` | Delete Task |

## recommendations

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/recommendations` | List Recommendations |
| PATCH | `/api/v1/recommendations/{recommendation_id}/decision` | Decide |
| PATCH | `/api/v1/recommendations/{recommendation_id}/evaluate` | Evaluate |

## reviews

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/reviews` | List Reviews |
| POST | `/api/v1/reviews` | Create Review |
| GET | `/api/v1/reviews/{review_id}` | Read Review |
| DELETE | `/api/v1/reviews/{review_id}` | Delete Review |

## settings

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/settings` | Read Settings |
| PATCH | `/api/v1/settings` | Update Settings |

## users

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/users/me` | Read User Me |
| PATCH | `/api/v1/users/me` | Update User Me |
| PUT | `/api/v1/users/me/password` | Update Password |

## utils

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/utils/health-check` | Health Check |
| GET | `/health` | Health |

## Behavioural notes

* `POST /coach/run` returns `available: false` when AI is disabled; it does not raise.
* `PATCH /recommendations/{id}/decision` enforces the transition table in `docs/AI_BEHAVIOUR.md`; illegal transitions return 409.
* `POST /assessments/{id}/revise` requires a reason and preserves the original row.
* `PUT /habits/{id}/logs` is idempotent per `(habit, log_date)`.
* `GET /export` returns a JSON attachment and records an audit event.

Total documented operations: 81.
