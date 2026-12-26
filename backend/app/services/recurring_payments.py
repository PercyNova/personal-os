import calendar
from datetime import UTC, date, datetime, time
from decimal import Decimal

from sqlmodel import Session, select

from app.models.finance import FinanceAccount, FinanceTransaction
from app.models.recurring_payment import RecurringPayment

ZERO = Decimal("0.00")


def add_month(value: date, anchor_day: int | None = None) -> date:
    month_index = value.month
    year = value.year + (month_index // 12)
    month = (month_index % 12) + 1
    day = anchor_day or value.day
    return date(year, month, min(day, calendar.monthrange(year, month)[1]))


def process_due_payments(session: Session, user_id) -> int:
    """Create ledger expenses for every due occurrence, idempotently, when Finance is opened."""
    today = date.today()
    rows = session.exec(
        select(RecurringPayment).where(
            RecurringPayment.user_id == user_id,
            RecurringPayment.status == "active",
        )
    ).all()
    created = 0
    for payment in rows:
        account = session.get(FinanceAccount, payment.account_id)
        if account is None or account.is_archived:
            continue
        while payment.next_due_date <= today:
            due = payment.next_due_date
            if payment.end_date is not None and due > payment.end_date:
                payment.status = "completed"
                break
            occurred_at = datetime.combine(due, time(hour=12), tzinfo=UTC)
            existing = session.exec(
                select(FinanceTransaction).where(
                    FinanceTransaction.user_id == user_id,
                    FinanceTransaction.recurring_payment_id == payment.id,
                    FinanceTransaction.occurred_at == occurred_at,
                )
            ).first()
            if existing is None:
                session.add(
                    FinanceTransaction(
                        user_id=user_id,
                        account_id=payment.account_id,
                        recurring_payment_id=payment.id,
                        transaction_type="expense",
                        amount=payment.amount,
                        category=payment.category,
                        merchant=payment.merchant,
                        description=payment.name,
                        occurred_at=occurred_at,
                        notes="Automatically generated from recurring payment schedule.",
                    )
                )
                created += 1
            payment.occurrences_created += 1
            if payment.term_months is not None and payment.occurrences_created >= payment.term_months:
                payment.status = "completed"
                break
            payment.next_due_date = add_month(due, payment.start_date.day)
            if payment.end_date is not None and payment.next_due_date > payment.end_date:
                payment.status = "completed"
                break
        session.add(payment)
    if created or rows:
        session.commit()
    return created


def recurring_summary(session: Session, user_id) -> dict:
    rows = session.exec(
        select(RecurringPayment).where(
            RecurringPayment.user_id == user_id,
            RecurringPayment.status == "active",
        )
    ).all()
    today = date.today()
    categories: dict[str, Decimal] = {}
    due_total = ZERO
    monthly_total = ZERO
    month_start = datetime(today.year, today.month, 1, tzinfo=UTC)
    month_end = datetime(today.year + (today.month == 12), (today.month % 12) + 1, 1, tzinfo=UTC)
    for row in rows:
        monthly_total += row.amount
        categories[row.category] = categories.get(row.category, ZERO) + row.amount
        due_in_month = row.next_due_date.year == today.year and row.next_due_date.month == today.month
        paid_in_month = session.exec(select(FinanceTransaction).where(
            FinanceTransaction.recurring_payment_id == row.id,
            FinanceTransaction.occurred_at >= month_start,
            FinanceTransaction.occurred_at < month_end,
        )).first() is not None
        if due_in_month or paid_in_month:
            due_total += row.amount
    return {
        "active_count": len(rows),
        "monthly_commitment": monthly_total,
        "due_this_month": due_total,
        "paused_count": len(session.exec(select(RecurringPayment).where(
            RecurringPayment.user_id == user_id,
            RecurringPayment.status == "paused",
        )).all()),
        "spending_by_category": [
            {"category": key, "amount": value}
            for key, value in sorted(categories.items(), key=lambda item: item[1], reverse=True)
        ],
    }
