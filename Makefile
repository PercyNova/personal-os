.PHONY: help backend-dev frontend-dev test test-backend test-frontend lint migrate seed up down logs

help:
	@echo "backend-dev   run the API on :8000"
	@echo "frontend-dev  run Vite on :5173 (proxies /api to :8000)"
	@echo "test          run backend and frontend test suites"
	@echo "lint          run ruff and tsc"
	@echo "migrate       apply database migrations"
	@echo "seed          seed dimensions and the owner account"
	@echo "up / down     start or stop the docker compose stack"

backend-dev:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

frontend-dev:
	cd frontend && npm run dev

test: test-backend test-frontend

test-backend:
	cd backend && uv run pytest

test-frontend:
	cd frontend && npm run test

lint:
	cd backend && uv run ruff check app tests
	cd frontend && npm run typecheck

migrate:
	cd backend && uv run alembic upgrade head

seed:
	cd backend && uv run python -m app.initial_data

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f
