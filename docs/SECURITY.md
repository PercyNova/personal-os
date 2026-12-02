# Security and privacy

## Threat model

The application holds the most sensitive category of personal data: identity
statements, limiting behaviours, journal entries, financial and psychological
self-assessments. The primary risks are unauthorised access, accidental
disclosure through AI providers, and silent loss of history.

The deployment assumption is a single owner, a private host, and no untrusted
multi-tenant use.

## Authentication and authorisation

* Single owner account, provisioned from `FIRST_SUPERUSER` and
  `FIRST_SUPERUSER_PASSWORD`. There is no registration endpoint.
* Passwords are hashed with Argon2 via `pwdlib`. Plaintext never touches the
  database or logs.
* Sessions are stateless JWTs signed with `SECRET_KEY`, HS256, expiry
  `ACCESS_TOKEN_EXPIRE_MINUTES` (24 h by default).
* Every route depends on `CurrentUser`. Ownership is enforced in the query, and
  another user's record returns 404 rather than 403 so existence is not
  disclosed.
* Tokens are held in `localStorage`. This is acceptable for a single-owner
  private deployment but is the main reason not to expose the app publicly
  without TLS and a proxy that strips untrusted origins.

### Required for remote access

1. Terminate TLS at the reverse proxy (Caddy, Traefik or nginx with certificates).
2. Set `BACKEND_CORS_ORIGINS` to the exact public origin.
3. Keep PostgreSQL unpublished; only the backend container reaches it.
4. Rate limit `POST /api/v1/login/access-token` at the proxy.

## Secrets

* All secrets come from the environment; `.env` is git-ignored and `.env.example`
  contains placeholders only.
* The settings model refuses to start in `ENVIRONMENT=production` while
  `SECRET_KEY` or `FIRST_SUPERUSER_PASSWORD` is still `changethis`.
* Rotating `SECRET_KEY` invalidates all existing tokens — an acceptable
  emergency action.
* Never log tokens, password hashes or AI API keys. The audit trail records
  entity type, id, action and a small payload, not record contents.

## AI privacy

| Mode | Behaviour |
| --- | --- |
| `disabled` (default) | No outbound request is made. Every module still works. |
| `local` | Sends context to a model you host (for example Ollama on `localhost:11434`). |
| `private_cloud` | Sends context to an explicitly configured provider endpoint. |

Additional controls:

* `allow_ai_analysis` must be true for the coach to run at all.
* Journal entries are included only when `allow_journal_ai` is true **and** the
  entry's own `ai_processing_allowed` flag is true.
* `GET /coach/context-preview` shows exactly what would be transmitted, including
  counts per record type.
* Prompts contain record summaries with ids and dates, not full journal text
  unless permitted.
* `AI_SEND_JOURNAL` is a server-side kill switch that overrides user settings.

Do not enable a cloud provider for a deployment where the operator has not
accepted that personal records leave the machine.

## Data handling

* Export: `GET /api/v1/export` returns a JSON attachment containing the profile,
  identity, assessments, goals, habits and logs, journal, projects, resources,
  recommendations, reviews and audit events. The export itself is audited.
* Deletion: deleting the owner account cascades to owned records. Deletion
  requests must also cover derived data — `ai_interactions` and
  `coaching_recommendations` are owned rows and are removed with the user.
* Backups retain data beyond a deletion request for the retention window; this
  must be disclosed to the data subject (POPIA condition: openness).

## POPIA notes (South Africa)

* Lawful basis: the owner is the data subject and the operator. No third-party
  data subjects are processed by default.
* Purpose limitation: records are used only for the owner's development work.
* Minimality: collect only what the methodology uses.
* Security safeguards: encryption in transit (TLS at the proxy), access control,
  audit trail.
* Data subject participation: export and deletion are self-service.
* Cross-border transfer: only relevant if `private_cloud` AI is enabled. Record
  the provider and region in `REUSE_REGISTRY.md` when that happens.

## Backups

Recommended operational procedure (not automated in-app):

```bash
# nightly
docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" \
  | gzip > "backups/personal-os-$(date +%F).sql.gz"

# restore rehearsal, quarterly
gunzip -c backups/personal-os-YYYY-MM-DD.sql.gz \
  | docker compose exec -T db psql -U "$POSTGRES_USER" -d personal_os_restore_test
```

`BACKUP_RETENTION_DAYS` (default 14) documents the intended window. AC-15 stays
open until a restore has been executed and recorded.

## Checklist before exposing the deployment

- [ ] `SECRET_KEY` is 32+ random bytes and unique to this deployment.
- [ ] `FIRST_SUPERUSER_PASSWORD` is strong and stored in a password manager.
- [ ] `POSTGRES_PASSWORD` is strong; the database port is not published.
- [ ] TLS terminates at the proxy; HTTP redirects to HTTPS.
- [ ] `BACKEND_CORS_ORIGINS` lists only the real origin.
- [ ] Login endpoint is rate limited.
- [ ] Backups run nightly and a restore has been tested.
- [ ] AI mode is `disabled` unless a provider has been chosen deliberately.
- [ ] `.env` is not committed and not world-readable on the host.
