import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Column, Numeric
from sqlmodel import Field

from app.models.base import BaseTable


class RecurringPayment(BaseTable, table=True):
    __tablename__ = "recurring_payments"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    account_id: uuid.UUID = Field(foreign_key="finance_accounts.id", ondelete="RESTRICT", index=True)
    name: str = Field(max_length=160)
    amount: Decimal = Field(sa_column=Column(Numeric(14, 2), nullable=False))
    category: str = Field(default="subscriptions", max_length=60, index=True)
    merchant: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=240)
    start_date: date
    next_due_date: date = Field(index=True)
    end_date: date | None = None
    term_months: int | None = None
    occurrences_created: int = Field(default=0)
    status: str = Field(default="active", max_length=16, index=True)
