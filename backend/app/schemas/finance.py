from typing import Annotated
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.schemas.common import Schema

AccountType = Literal["bank", "cash", "savings", "credit_card", "loan"]
TransactionType = Literal["income", "expense", "transfer", "refund", "interest"]
CardGradient = Literal["mist", "sage", "moss", "olive", "sand", "clay", "terracotta", "rose", "mauve", "lilac", "blue", "ocean", "teal", "amber", "honey", "charcoal", "graphite", "plum", "cocoa", "forest"]

class FinanceAccountCreate(SQLModel):
    name: str = Field(min_length=1, max_length=120)
    account_type: AccountType
    institution: str | None = Field(default=None, max_length=120)
    opening_balance: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    credit_limit: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    notes: str | None = None
    savings_goal: str | None = Field(default=None, max_length=160)
    target_amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    target_date: date | None = None
    card_gradient: CardGradient = "mist"

    @model_validator(mode="after")
    def validate_savings_target(self):
        if self.account_type != "savings" and any((self.savings_goal, self.target_amount, self.target_date)):
            raise ValueError("Savings targets can only be set on savings accounts")
        if bool(self.savings_goal) != (self.target_amount is not None):
            raise ValueError("Enter both a savings goal and its target amount")
        return self

    @model_validator(mode="after")
    def validate_credit_limit(self):
        if self.account_type == "credit_card" and self.credit_limit is not None and self.opening_balance > self.credit_limit:
            raise ValueError("Opening card balance cannot exceed its credit limit")
        return self

Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
Month = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]


class SavingsPlan(SQLModel):
    label: str = Field(default="", max_length=80)
    target: Money | None = None
    monthly: Money = Decimal("0")
    months: dict[Month, Money] = Field(default_factory=dict, max_length=600)


class SavingsRecord(SQLModel):
    month: Month
    from_account_id: uuid.UUID | None = None


class FinanceAccountPublic(Schema):
    savings_plan: dict | None = None
    id: uuid.UUID
    name: str
    account_type: str
    institution: str | None
    currency: str
    opening_balance: Decimal
    current_balance: Decimal
    credit_limit: Decimal | None
    available_credit: Decimal | None
    notes: str | None
    savings_goal: str | None
    target_amount: Decimal | None
    target_date: date | None
    card_gradient: str
    is_archived: bool
    created_at: datetime

class FinanceAccountUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    institution: str | None = Field(default=None, max_length=120)
    savings_goal: str | None = Field(default=None, max_length=160)
    target_amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    target_date: date | None = None
    card_gradient: CardGradient | None = None

    @model_validator(mode="after")
    def validate_target_pair(self):
        if self.savings_goal is not None and not self.savings_goal.strip():
            raise ValueError("Savings goal cannot be empty")
        if (self.savings_goal is None) != (self.target_amount is None):
            raise ValueError("Enter both a savings goal and its target amount")
        return self

class FinanceTransactionCreate(SQLModel):
    account_id: uuid.UUID
    destination_account_id: uuid.UUID | None = None
    transaction_type: TransactionType
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    category: str = Field(default="other", min_length=1, max_length=60)
    merchant: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=240)
    occurred_at: datetime
    notes: str | None = None

    @model_validator(mode="after")
    def validate_transfer(self):
        if self.transaction_type == "transfer":
            if self.destination_account_id is None:
                raise ValueError("Choose a destination account for a transfer")
            if self.destination_account_id == self.account_id:
                raise ValueError("Source and destination accounts must be different")
        elif self.destination_account_id is not None:
            raise ValueError("Only transfers can have a destination account")
        return self

class FinanceTransactionUpdate(SQLModel):
    account_id: uuid.UUID | None = None
    destination_account_id: uuid.UUID | None = None
    transaction_type: TransactionType | None = None
    amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    merchant: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=240)
    occurred_at: datetime | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def require_change(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update")
        return self

class FinanceTransactionPublic(Schema):
    id: uuid.UUID
    account_id: uuid.UUID
    account_name: str
    destination_account_id: uuid.UUID | None
    destination_account_name: str | None
    transaction_type: str
    amount: Decimal
    category: str
    merchant: str | None
    description: str | None
    occurred_at: datetime
    notes: str | None
    recurring_payment_id: uuid.UUID | None = None
    created_at: datetime

class SpendingCategory(SQLModel):
    category: str
    amount: Decimal

class FinanceOverview(SQLModel):
    currency: str
    month_income: Decimal
    month_spending: Decimal
    month_net: Decimal
    total_assets: Decimal
    total_debt: Decimal
    net_worth: Decimal
    account_count: int
    transaction_count_month: int
    spending_by_category: list[SpendingCategory]
