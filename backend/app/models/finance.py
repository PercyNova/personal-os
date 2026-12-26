import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import JSON, Column, Numeric
from sqlmodel import Field

from app.models.base import BaseTable


class FinanceAccount(BaseTable, table=True):
    __tablename__ = "finance_accounts"
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    name: str = Field(max_length=120)
    account_type: str = Field(max_length=24, index=True)
    institution: str | None = Field(default=None, max_length=120)
    currency: str = Field(default="ZAR", max_length=3)
    opening_balance: Decimal = Field(default=Decimal("0.00"), sa_column=Column(Numeric(14, 2), nullable=False))
    savings_goal: str | None = Field(default=None, max_length=160)
    target_amount: Decimal | None = Field(default=None, sa_column=Column(Numeric(14, 2), nullable=True))
    target_date: date | None = None
    card_gradient: str = Field(default="mist", max_length=40)
    credit_limit: Decimal | None = Field(default=None, sa_column=Column(Numeric(14, 2), nullable=True))
    notes: str | None = None
    is_archived: bool = False
    savings_plan: dict | None = Field(default=None, sa_column=Column(JSON, nullable=True))

class FinanceTransaction(BaseTable, table=True):
    __tablename__ = "finance_transactions"
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    account_id: uuid.UUID = Field(foreign_key="finance_accounts.id", ondelete="RESTRICT", index=True)
    destination_account_id: uuid.UUID | None = Field(default=None, foreign_key="finance_accounts.id", ondelete="RESTRICT", index=True)
    transaction_type: str = Field(max_length=24, index=True)
    amount: Decimal = Field(sa_column=Column(Numeric(14, 2), nullable=False))
    category: str = Field(default="other", max_length=60, index=True)
    merchant: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=240)
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(UTC), index=True)
    notes: str | None = None
    recurring_payment_id: uuid.UUID | None = Field(default=None, foreign_key="recurring_payments.id", ondelete="SET NULL", index=True)
