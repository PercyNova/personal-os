from collections import defaultdict
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
import uuid

from sqlmodel import Session, select

from app.models.finance import FinanceAccount, FinanceTransaction

ZERO = Decimal("0.00")
ASSETS = {"bank", "cash", "savings"}
LIABILITIES = {"credit_card", "loan"}

def account_balances(accounts: list[FinanceAccount], transactions: list[FinanceTransaction]) -> dict[uuid.UUID, Decimal]:
    balances = {a.id: a.opening_balance for a in accounts}
    by_id = {a.id: a for a in accounts}
    for tx in transactions:
        source, dest = by_id.get(tx.account_id), by_id.get(tx.destination_account_id)
        if tx.transaction_type == "transfer":
            if source:
                balances[source.id] += -tx.amount if source.account_type in ASSETS else tx.amount
            if dest:
                balances[dest.id] += tx.amount if dest.account_type in ASSETS else -tx.amount
            continue
        if source is None:
            continue
        liability = source.account_type in LIABILITIES
        if tx.transaction_type == "income":
            balances[source.id] += -tx.amount if liability else tx.amount
        elif tx.transaction_type == "expense":
            balances[source.id] += tx.amount if liability else -tx.amount
        elif tx.transaction_type == "refund":
            balances[source.id] += -tx.amount if liability else tx.amount
        elif tx.transaction_type == "interest":
            balances[source.id] += tx.amount if liability else -tx.amount
    return balances

def load_finance_data(session: Session, user_id: uuid.UUID) -> tuple[list[FinanceAccount], list[FinanceTransaction]]:
    accounts = session.exec(select(FinanceAccount).where(
        FinanceAccount.user_id == user_id, FinanceAccount.is_archived == False  # noqa: E712
    ).order_by(FinanceAccount.name)).all()
    transactions = session.exec(select(FinanceTransaction).where(FinanceTransaction.user_id == user_id)).all()
    return accounts, transactions

def account_public(account: FinanceAccount, balance: Decimal) -> dict[str, Any]:
    available = account.credit_limit - balance if account.account_type == "credit_card" and account.credit_limit is not None else None
    return {**account.model_dump(), "current_balance": balance, "available_credit": available}

def monthly_summary(transactions: list[FinanceTransaction], now: datetime | None = None) -> tuple[Decimal, Decimal, Decimal, int, list[dict[str, str | Decimal]]]:
    now = now or datetime.now(UTC)
    start = datetime(now.year, now.month, 1, tzinfo=UTC)
    income, spending, count = ZERO, ZERO, 0
    categories = defaultdict(lambda: ZERO)
    for tx in transactions:
        occurred = tx.occurred_at.replace(tzinfo=UTC) if tx.occurred_at.tzinfo is None else tx.occurred_at
        if occurred < start or occurred > now:
            continue
        count += 1
        if tx.transaction_type == "income":
            income += tx.amount
        elif tx.transaction_type in {"expense", "interest"}:
            spending += tx.amount
            categories[tx.category] += tx.amount
        elif tx.transaction_type == "refund":
            spending -= tx.amount
            categories[tx.category] -= tx.amount
    items = [{"category": k, "amount": v} for k, v in sorted(categories.items(), key=lambda x: x[1], reverse=True) if v != ZERO]
    return income, max(spending, ZERO), income - spending, count, items
