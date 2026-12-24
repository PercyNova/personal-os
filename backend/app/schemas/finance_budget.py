import uuid
from datetime import date
from decimal import Decimal

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.schemas.common import Schema


class FinanceBudgetUpsert(SQLModel):
    category: str = Field(min_length=1, max_length=60)
    month_start: date
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    rollover_enabled: bool = False

    @model_validator(mode="after")
    def month_must_start_on_first(self):
        if self.month_start.day != 1:
            raise ValueError("Budget month_start must be the first day of a month")
        return self


class FinanceBudgetPublic(Schema):
    id: uuid.UUID
    category: str
    month_start: date
    amount: Decimal
    rollover_enabled: bool
    spent: Decimal
    rollover_amount: Decimal
    available: Decimal
    remaining: Decimal
    created_at: date | None = None


class FinanceBudgetSummary(SQLModel):
    month_start: date
    total_budget: Decimal
    total_spent: Decimal
    total_available: Decimal
    total_remaining: Decimal
    budgets: list[FinanceBudgetPublic]
