from fastapi import APIRouter

from app.api.routes import (
    analytics,
    auth,
    coach,
    dimensions,
    export,
    finance,
    finance_budgets,
    fitness,
    food,
    goals,
    habits,
    health,
    identity,
    journal,
    profile,
    projects,
    resources,
    reviews,
    users,
    utils,
)
from app.api.routes import settings as settings_routes
from app.api.routes import recurring_payments

api_router = APIRouter()
for router in (
    auth.router,
    users.router,
    profile.router,
    identity.router,
    dimensions.router,
    dimensions.assessments_router,
    goals.router,
    goals.milestones_router,
    habits.router,
    food.router,
    finance.router,
    finance_budgets.router,
    recurring_payments.router,
    fitness.router,
    health.router,
    journal.router,
    projects.router,
    projects.tasks_router,
    resources.router,
    coach.router,
    coach.recommendations_router,
    analytics.router,
    reviews.router,
    settings_routes.router,
    export.router,
    utils.router,
):
    api_router.include_router(router)
