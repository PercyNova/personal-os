import uuid

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models.finance import FinanceAccount
from app.models.recurring_payment import RecurringPayment
from app.schemas.common import Page
from app.schemas.recurring_payment import (
    RecurringPaymentCreate,
    RecurringPaymentPublic,
    RecurringPaymentSummary,
    RecurringPaymentUpdate,
)
from app.services import audit
from app.services.recurring_payments import (
    add_month,
    process_due_payments,
    recurring_summary,
)

router = APIRouter(prefix="/finance/recurring", tags=["finance"])


def public_row(session: SessionDep, row: RecurringPayment) -> RecurringPaymentPublic:
    account = session.get(FinanceAccount, row.account_id)
    return RecurringPaymentPublic(
        **row.model_dump(),
        account_name=account.name if account else "Unknown account",
    )


@router.get("", response_model=Page[RecurringPaymentPublic])
def list_recurring_payments(session: SessionDep, current_user: CurrentUser) -> Page[RecurringPaymentPublic]:
    process_due_payments(session, current_user.id)
    rows = session.exec(
        select(RecurringPayment)
        .where(RecurringPayment.user_id == current_user.id)
        .order_by(RecurringPayment.status, RecurringPayment.next_due_date)
    ).all()
    return Page(data=[public_row(session, row) for row in rows], count=len(rows))


@router.get("/summary", response_model=RecurringPaymentSummary)
def read_recurring_summary(session: SessionDep, current_user: CurrentUser) -> RecurringPaymentSummary:
    process_due_payments(session, current_user.id)
    return RecurringPaymentSummary(**recurring_summary(session, current_user.id))


@router.post("", response_model=RecurringPaymentPublic, status_code=201)
def create_recurring_payment(
    *, session: SessionDep, current_user: CurrentUser, payload: RecurringPaymentCreate
) -> RecurringPaymentPublic:
    account = owned(session, FinanceAccount, payload.account_id, current_user)
    if account.is_archived:
        raise HTTPException(status_code=400, detail="Archived accounts cannot be used")
    end_date = add_month(payload.start_date)
    if payload.term_months is not None:
        end_date = payload.start_date
        for _ in range(payload.term_months - 1):
            end_date = add_month(end_date, payload.start_date.day)
    row = RecurringPayment(
        user_id=current_user.id,
        account_id=payload.account_id,
        name=payload.name.strip(),
        amount=payload.amount,
        category=payload.category.strip().lower(),
        merchant=payload.merchant.strip() if payload.merchant else None,
        description=payload.description,
        start_date=payload.start_date,
        next_due_date=payload.start_date,
        end_date=end_date if payload.term_months is not None else None,
        term_months=payload.term_months,
    )
    audit.record(
        session=session, user=current_user, entity_type="recurring_payment",
        entity_id=row.id, action="create",
        payload={"amount": str(row.amount), "category": row.category, "term_months": row.term_months},
    )
    commit(session, row)
    return public_row(session, row)


@router.patch("/{payment_id}", response_model=RecurringPaymentPublic)
def update_recurring_payment(
    payment_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
    payload: RecurringPaymentUpdate,
) -> RecurringPaymentPublic:
    row = owned(session, RecurringPayment, payment_id, current_user)
    changes = payload.model_dump(exclude_unset=True)
    if "account_id" in changes and changes["account_id"] is not None:
        account = owned(session, FinanceAccount, changes["account_id"], current_user)
        if account.is_archived:
            raise HTTPException(status_code=400, detail="Archived accounts cannot be used")
    if row.status in {"completed", "cancelled"} and changes.get("status") == "active":
        raise HTTPException(status_code=400, detail="Completed or cancelled schedules cannot be restarted")
    if "name" in changes and changes["name"] is not None:
        changes["name"] = changes["name"].strip()
    before = {"name": row.name, "account_id": str(row.account_id), "amount": str(row.amount), "category": row.category, "merchant": row.merchant, "status": row.status}
    for key, value in changes.items():
        if key == "category" and value is not None:
            value = value.strip().lower()
        if key == "merchant" and value is not None:
            value = value.strip() or None
        setattr(row, key, value)
    audit.record(
        session=session, user=current_user, entity_type="recurring_payment",
        entity_id=row.id, action="update",
        payload={"before": before, "after": {key: str(value) for key, value in changes.items()}},
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return public_row(session, row)



@router.delete("/{payment_id}")
def delete_recurring_payment(
    payment_id: uuid.UUID,
    *,
    session: SessionDep,
    current_user: CurrentUser,
) -> dict[str, str]:
    row = owned(session, RecurringPayment, payment_id, current_user)
    audit.record(
        session=session, user=current_user, entity_type="recurring_payment",
        entity_id=row.id, action="delete",
        payload={
            "name": row.name,
            "account_id": str(row.account_id),
            "amount": str(row.amount),
            "category": row.category,
            "merchant": row.merchant,
            "status": row.status,
            "start_date": row.start_date.isoformat(),
            "next_due_date": row.next_due_date.isoformat(),
            "end_date": row.end_date.isoformat() if row.end_date else None,
            "term_months": row.term_months,
            "occurrences_created": row.occurrences_created,
            "description": row.description,
            "created_at": row.created_at.isoformat(),
        },
    )
    session.delete(row)
    session.commit()
    return {"message": "Recurring payment deleted; its audit record was retained"}
