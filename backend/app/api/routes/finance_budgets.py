import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models.finance import FinanceTransaction
from app.models.finance_budget import FinanceBudget
from app.schemas.finance_budget import FinanceBudgetPublic, FinanceBudgetSummary, FinanceBudgetUpsert
from app.services import audit

router = APIRouter(prefix="/finance/budgets", tags=["finance"])
ZERO = Decimal("0.00")


def shift_month(value: date, offset: int) -> date:
    index = value.year * 12 + value.month - 1 + offset
    year, month0 = divmod(index, 12)
    return date(year, month0 + 1, 1)


def month_spend(transactions: list[FinanceTransaction], category: str, start: date) -> Decimal:
    end = shift_month(start, 1)
    start_dt = datetime(start.year, start.month, 1, tzinfo=timezone.utc)
    end_dt = datetime(end.year, end.month, 1, tzinfo=timezone.utc)
    total = ZERO
    for tx in transactions:
        occurred = tx.occurred_at
        if occurred.tzinfo is None:
            occurred = occurred.replace(tzinfo=timezone.utc)
        if not start_dt <= occurred < end_dt or tx.category != category:
            continue
        if tx.transaction_type in {"expense", "interest"}:
            total += tx.amount
        elif tx.transaction_type == "refund":
            total -= tx.amount
    return max(total, ZERO)


def carried_amount(
    category: str,
    month_start: date,
    budgets_by_month: dict[tuple[str, date], FinanceBudget],
    transactions: list[FinanceTransaction],
    depth: int = 0,
) -> Decimal:
    if depth >= 120:
        return ZERO
    previous_month = shift_month(month_start, -1)
    previous = budgets_by_month.get((category, previous_month))
    if previous is None:
        return ZERO
    prior_rollover = (
        carried_amount(category, previous_month, budgets_by_month, transactions, depth + 1)
        if previous.rollover_enabled
        else ZERO
    )
    return max(previous.amount + prior_rollover - month_spend(transactions, category, previous_month), ZERO)


def budget_rows(session: SessionDep, user_id: uuid.UUID, month_start: date) -> list[FinanceBudgetPublic]:
    budgets = session.exec(select(FinanceBudget).where(
        FinanceBudget.user_id == user_id,
        FinanceBudget.month_start == month_start,
    ).order_by(FinanceBudget.category)).all()
    all_budgets = session.exec(select(FinanceBudget).where(FinanceBudget.user_id == user_id)).all()
    transactions = session.exec(select(FinanceTransaction).where(FinanceTransaction.user_id == user_id)).all()
    by_key = {(budget.category, budget.month_start): budget for budget in all_budgets}
    rows = []
    for budget in budgets:
        rollover = carried_amount(budget.category, month_start, by_key, transactions) if budget.rollover_enabled else ZERO
        spent = month_spend(transactions, budget.category, month_start)
        available = budget.amount + rollover
        rows.append(FinanceBudgetPublic(
            **budget.model_dump(),
            spent=spent,
            rollover_amount=rollover,
            available=available,
            remaining=available - spent,
        ))
    return rows


@router.get("", response_model=FinanceBudgetSummary)
def list_budgets(
    session: SessionDep,
    current_user: CurrentUser,
    month_start: date | None = Query(default=None),
) -> FinanceBudgetSummary:
    month_start = month_start or date.today().replace(day=1)
    if month_start.day != 1:
        raise HTTPException(status_code=422, detail="month_start must be the first day of a month")
    rows = budget_rows(session, current_user.id, month_start)
    return FinanceBudgetSummary(
        month_start=month_start,
        total_budget=sum((row.amount for row in rows), ZERO),
        total_spent=sum((row.spent for row in rows), ZERO),
        total_available=sum((row.available for row in rows), ZERO),
        total_remaining=sum((row.remaining for row in rows), ZERO),
        budgets=rows,
    )


@router.post("", response_model=FinanceBudgetPublic, status_code=201)
def upsert_budget(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: FinanceBudgetUpsert,
) -> FinanceBudgetPublic:
    category = payload.category.strip().lower()
    existing = session.exec(select(FinanceBudget).where(
        FinanceBudget.user_id == current_user.id,
        FinanceBudget.category == category,
        FinanceBudget.month_start == payload.month_start,
    )).first()
    if existing:
        existing.amount = payload.amount
        existing.rollover_enabled = payload.rollover_enabled
        session.add(existing)
        session.commit()
        session.refresh(existing)
    else:
        existing = FinanceBudget(
            user_id=current_user.id,
            category=category,
            month_start=payload.month_start,
            amount=payload.amount,
            rollover_enabled=payload.rollover_enabled,
        )
        audit.record(
            session=session,
            user=current_user,
            entity_type="finance_budget",
            entity_id=existing.id,
            action="create",
            payload={"category": category, "amount": str(payload.amount)},
        )
        commit(session, existing)
    return next(row for row in budget_rows(session, current_user.id, payload.month_start) if row.id == existing.id)


@router.delete("/{budget_id}")
def delete_budget(
    budget_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
) -> dict[str, str]:
    row = owned(session, FinanceBudget, budget_id, current_user)
    session.delete(row)
    session.commit()
    return {"message": "Budget deleted"}
