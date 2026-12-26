import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.schemas.common import Schema

RecurringStatus = Literal["active", "paused", "cancelled", "completed"]


class RecurringPaymentCreate(SQLModel):
    account_id: uuid.UUID
    name: str = Field(min_length=1, max_length=160)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    category: str = Field(default="subscriptions", min_length=1, max_length=60)
    merchant: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=240)
    start_date: date
    term_months: int | None = Field(default=None, ge=1, le=600)

class RecurringPaymentUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    merchant: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=240)
    account_id: uuid.UUID | None = None
    status: RecurringStatus | None = None

    @model_validator(mode="after")
    def require_change(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update")
        return self

class RecurringPaymentPublic(Schema):
    id: uuid.UUID
    account_id: uuid.UUID
    account_name: str
    name: str
    amount: Decimal
    category: str
    merchant: str | None
    description: str | None
    start_date: date
    next_due_date: date
    end_date: date | None
    term_months: int | None
    occurrences_created: int
    status: str
    created_at: datetime

class RecurringPaymentSummary(SQLModel):
    active_count: int
    monthly_commitment: Decimal
    due_this_month: Decimal
    paused_count: int
    spending_by_category: list[dict[str, str | Decimal]]
