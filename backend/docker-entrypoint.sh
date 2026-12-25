#!/usr/bin/env sh
set -eu

alembic upgrade head
python -m app.initial_data

exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --no-server-header
