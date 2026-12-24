import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Column, Numeric, UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class FinanceBudget(BaseTable, table=True):
    __tablename__ = "finance_budgets"
    __table_args__ = (UniqueConstraint("user_id", "category", "month_start", name="uq_finance_budget_user_category_month"),)

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    category: str = Field(max_length=60, index=True)
    month_start: date = Field(index=True)
    amount: Decimal = Field(sa_column=Column(Numeric(14, 2), nullable=False))
    rollover_enabled: bool = Field(default=False)
