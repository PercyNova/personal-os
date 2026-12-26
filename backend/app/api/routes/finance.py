import uuid
from datetime import UTC, datetime
from decimal import Decimal

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models.finance import FinanceAccount, FinanceTransaction
from app.models.recurring_payment import RecurringPayment
from app.schemas.common import Page
from app.schemas.finance import (
    FinanceAccountCreate,
    FinanceAccountPublic,
    FinanceAccountUpdate,
    FinanceOverview,
    FinanceTransactionCreate,
    FinanceTransactionPublic,
    FinanceTransactionUpdate,
    SavingsPlan,
    SavingsRecord,
    SpendingCategory,
)
from app.services import audit
from app.services.finance import (
    account_balances,
    account_public,
    load_finance_data,
    monthly_summary,
)
from app.services.recurring_payments import process_due_payments

router = APIRouter(prefix="/finance", tags=["finance"])


def transaction_public(session: SessionDep, row: FinanceTransaction) -> FinanceTransactionPublic:
    account = session.get(FinanceAccount, row.account_id)
    destination = session.get(FinanceAccount, row.destination_account_id) if row.destination_account_id else None
    return FinanceTransactionPublic(
        **row.model_dump(),
        account_name=account.name if account else "Unknown account",
        destination_account_name=destination.name if destination else None,
    )


@router.get("/accounts", response_model=Page[FinanceAccountPublic])
def list_accounts(session: SessionDep, current_user: CurrentUser) -> Page[FinanceAccountPublic]:
    accounts, transactions = load_finance_data(session, current_user.id)
    balances = account_balances(accounts, transactions)
    rows = [
        FinanceAccountPublic(**account_public(account, balances[account.id]))
        for account in accounts
        if not account.is_archived
    ]
    return Page(data=rows, count=len(rows))


@router.post("/accounts", response_model=FinanceAccountPublic, status_code=201)
def create_account(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: FinanceAccountCreate,
) -> FinanceAccountPublic:
    row = FinanceAccount(
        user_id=current_user.id,
        name=payload.name.strip(),
        account_type=payload.account_type,
        institution=payload.institution,
        opening_balance=payload.opening_balance,
        savings_goal=payload.savings_goal,
        target_amount=payload.target_amount,
        target_date=payload.target_date,
        card_gradient=payload.card_gradient,
        credit_limit=payload.credit_limit,
        notes=payload.notes,
    )
    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_account",
        entity_id=row.id,
        action="create",
        payload={"account_type": row.account_type},
    )
    commit(session, row)
    return FinanceAccountPublic(**account_public(row, row.opening_balance))


def _savings_account(session: SessionDep, account_id: uuid.UUID, user: CurrentUser) -> FinanceAccount:
    account = owned(session, FinanceAccount, account_id, user)
    if account.account_type != "savings" or account.is_archived:
        raise HTTPException(status_code=400, detail="Choose an active savings account")
    return account


@router.put("/accounts/{account_id}/savings-plan", status_code=204)
def save_savings_plan(
    account_id: uuid.UUID,
    payload: SavingsPlan,
    session: SessionDep,
    current_user: CurrentUser,
) -> None:
    account = _savings_account(session, account_id, current_user)
    recorded = (account.savings_plan or {}).get("recorded", [])
    account.savings_plan = {**payload.model_dump(mode="json"), "recorded": recorded}
    commit(session, account)


@router.post("/accounts/{account_id}/savings-plan/record", status_code=204)
def record_savings(
    account_id: uuid.UUID,
    payload: SavingsRecord,
    session: SessionDep,
    current_user: CurrentUser,
) -> None:
    account = _savings_account(session, account_id, current_user)
    # Lock the row so a double tap cannot record the same month twice.
    session.refresh(account, with_for_update=True)
    plan = account.savings_plan or {}
    recorded = plan.get("recorded", [])
    if payload.month != datetime.now(UTC).strftime("%Y-%m") or payload.month in recorded:
        raise HTTPException(status_code=400, detail="Only the current month can be added, once")

    amount = Decimal(str(plan.get("months", {}).get(payload.month, plan.get("monthly", 0))))
    if amount <= 0:
        raise HTTPException(status_code=400, detail="No amount is planned for this month")

    source = account
    if payload.from_account_id:
        source = owned(session, FinanceAccount, payload.from_account_id, current_user)
        if source.is_archived or source.id == account.id or source.account_type in ("credit_card", "loan"):
            raise HTTPException(status_code=400, detail="Choose a bank, cash or other savings account")

    row = FinanceTransaction(
        user_id=current_user.id,
        account_id=source.id,
        destination_account_id=account.id if payload.from_account_id else None,
        transaction_type="transfer" if payload.from_account_id else "income",
        amount=amount,
        category="savings",
        description=plan.get("label") or "Savings plan",
        occurred_at=datetime.now(UTC),
    )
    account.savings_plan = {**plan, "recorded": [*recorded, payload.month]}
    session.add(account)
    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_transaction",
        entity_id=row.id,
        action="create",
        payload={"amount": str(amount)},
    )
    commit(session, row)


@router.patch("/accounts/{account_id}", response_model=FinanceAccountPublic)
def update_account(
    account_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: FinanceAccountUpdate,
) -> FinanceAccountPublic:
    row = owned(session, FinanceAccount, account_id, current_user)
    changes = payload.model_dump(exclude_unset=True)

    if row.account_type != "savings" and any(
        key in changes for key in ("savings_goal", "target_amount", "target_date")
    ):
        raise HTTPException(status_code=400, detail="Savings targets can only be set on savings accounts")
    if "savings_goal" in changes and changes["savings_goal"] is not None:
        changes["savings_goal"] = changes["savings_goal"].strip()
    if (
        "card_gradient" in changes
        and changes["card_gradient"] is not None
        and not changes["card_gradient"].strip()
    ):
        raise HTTPException(status_code=400, detail="Choose a card finish")

    before = {key: str(getattr(row, key)) for key in changes}
    for key, value in changes.items():
        setattr(row, key, value)

    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_account",
        entity_id=row.id,
        action="update",
        payload={"before": before, "after": {key: str(value) for key, value in changes.items()}},
    )
    commit(session, row)
    accounts, transactions = load_finance_data(session, current_user.id)
    balance = account_balances(accounts, transactions).get(row.id, row.opening_balance)
    return FinanceAccountPublic(**account_public(row, balance))


@router.delete("/accounts/{account_id}")
def delete_account(
    account_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
) -> dict[str, str]:
    row = owned(session, FinanceAccount, account_id, current_user)
    transactions = session.exec(
        select(FinanceTransaction).where(
            (FinanceTransaction.account_id == row.id)
            | (FinanceTransaction.destination_account_id == row.id)
        )
    ).all()
    recurring = session.exec(
        select(RecurringPayment).where(RecurringPayment.account_id == row.id)
    ).all()

    before = {
        "name": row.name,
        "account_type": row.account_type,
        "institution": row.institution,
        "opening_balance": str(row.opening_balance),
        "credit_limit": str(row.credit_limit) if row.credit_limit is not None else None,
        "card_gradient": row.card_gradient,
        "savings_goal": row.savings_goal,
        "target_amount": str(row.target_amount) if row.target_amount is not None else None,
        "target_date": row.target_date.isoformat() if row.target_date else None,
    }

    if transactions or recurring:
        row.is_archived = True
        audit.record(
            session=session,
            user=current_user,
            entity_type="finance_account",
            entity_id=row.id,
            action="archive",
            payload={
                "before": before,
                "reason": "Account has linked transaction or recurring history",
            },
        )
        session.add(row)
        session.commit()
        return {"message": "Account archived to preserve linked financial history"}

    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_account",
        entity_id=row.id,
        action="delete",
        payload={"before": before},
    )
    session.delete(row)
    session.commit()
    return {"message": "Account deleted"}


@router.get("/transactions", response_model=Page[FinanceTransactionPublic])
def list_transactions(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> Page[FinanceTransactionPublic]:
    process_due_payments(session, current_user.id)
    statement = select(FinanceTransaction).where(FinanceTransaction.user_id == current_user.id)
    count = len(session.exec(statement).all())
    rows = session.exec(
        statement.order_by(FinanceTransaction.occurred_at.desc()).offset(offset).limit(limit)
    ).all()
    return Page(data=[transaction_public(session, row) for row in rows], count=count)


@router.post("/transactions", response_model=FinanceTransactionPublic, status_code=201)
def create_transaction(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: FinanceTransactionCreate,
) -> FinanceTransactionPublic:
    source = owned(session, FinanceAccount, payload.account_id, current_user)
    if source.is_archived:
        raise HTTPException(status_code=400, detail="Archived accounts cannot be used")
    if payload.destination_account_id:
        destination = owned(session, FinanceAccount, payload.destination_account_id, current_user)
        if destination.is_archived:
            raise HTTPException(status_code=400, detail="Archived accounts cannot be used")

    values = payload.model_dump()
    values["category"] = payload.category.strip().lower()
    row = FinanceTransaction(user_id=current_user.id, **values)
    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_transaction",
        entity_id=row.id,
        action="create",
        payload={"transaction_type": row.transaction_type, "amount": str(row.amount)},
    )
    commit(session, row)
    return transaction_public(session, row)


@router.patch("/transactions/{transaction_id}", response_model=FinanceTransactionPublic)
def update_transaction(
    transaction_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: FinanceTransactionUpdate,
) -> FinanceTransactionPublic:
    row = owned(session, FinanceTransaction, transaction_id, current_user)
    before = {
        "account_id": str(row.account_id),
        "destination_account_id": str(row.destination_account_id) if row.destination_account_id else None,
        "transaction_type": row.transaction_type,
        "amount": str(row.amount),
        "category": row.category,
        "merchant": row.merchant,
        "description": row.description,
        "occurred_at": row.occurred_at.isoformat(),
        "notes": row.notes,
    }
    changes = payload.model_dump(exclude_unset=True)
    source_id = changes.get("account_id", row.account_id)
    destination_id = changes.get("destination_account_id", row.destination_account_id)
    transaction_type = changes.get("transaction_type", row.transaction_type)

    if source_id is None:
        raise HTTPException(status_code=400, detail="Choose an account")
    source = owned(session, FinanceAccount, source_id, current_user)
    if source.is_archived:
        raise HTTPException(status_code=400, detail="Archived accounts cannot be used")

    if transaction_type == "transfer":
        if destination_id is None or destination_id == source_id:
            raise HTTPException(
                status_code=400,
                detail="Choose a different destination account for this transfer",
            )
        destination = owned(session, FinanceAccount, destination_id, current_user)
        if destination.is_archived:
            raise HTTPException(status_code=400, detail="Archived accounts cannot be used")
    else:
        if destination_id is not None:
            raise HTTPException(status_code=400, detail="Only transfers can have a destination account")
        changes["destination_account_id"] = None

    if "category" in changes and changes["category"] is not None:
        changes["category"] = changes["category"].strip().lower()
    for key, value in changes.items():
        setattr(row, key, value)

    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_transaction",
        entity_id=row.id,
        action="update",
        payload={"before": before, "after": {key: str(value) for key, value in changes.items()}},
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return transaction_public(session, row)


@router.delete("/transactions/{transaction_id}")
def delete_transaction(
    transaction_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
) -> dict[str, str]:
    row = owned(session, FinanceTransaction, transaction_id, current_user)
    audit.record(
        session=session,
        user=current_user,
        entity_type="finance_transaction",
        entity_id=row.id,
        action="delete",
        payload={
            "before": {
                "account_id": str(row.account_id),
                "destination_account_id": str(row.destination_account_id) if row.destination_account_id else None,
                "transaction_type": row.transaction_type,
                "amount": str(row.amount),
                "category": row.category,
                "merchant": row.merchant,
                "description": row.description,
                "occurred_at": row.occurred_at.isoformat(),
                "notes": row.notes,
                "recurring_payment_id": str(row.recurring_payment_id) if row.recurring_payment_id else None,
            }
        },
    )
    session.delete(row)
    session.commit()
    return {"message": "Transaction deleted"}


@router.get("/overview", response_model=FinanceOverview)
def read_finance_overview(session: SessionDep, current_user: CurrentUser) -> FinanceOverview:
    process_due_payments(session, current_user.id)
    accounts, transactions = load_finance_data(session, current_user.id)
    balances = account_balances(accounts, transactions)
    assets = sum(
        (
            balances[account.id]
            for account in accounts
            if account.account_type in {"bank", "cash", "savings"}
        ),
        Decimal("0.00"),
    )
    debt = sum(
        (
            max(balances[account.id], Decimal("0.00"))
            for account in accounts
            if account.account_type in {"credit_card", "loan"}
        ),
        Decimal("0.00"),
    )
    income, spending, net, count, categories = monthly_summary(transactions)
    return FinanceOverview(
        currency="ZAR",
        month_income=income,
        month_spending=spending,
        month_net=net,
        total_assets=assets,
        total_debt=debt,
        net_worth=assets - debt,
        account_count=len(accounts),
        transaction_count_month=count,
        spending_by_category=[SpendingCategory(**item) for item in categories],
    )
