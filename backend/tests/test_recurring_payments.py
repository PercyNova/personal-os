from datetime import date, timedelta

API = "/api/v1/finance"


def test_recurring_payment_generates_due_ledger_expense_and_can_pause(client, token_headers):
    account = client.post(
        f"{API}/accounts",
        headers=token_headers,
        json={"name": "Main bank", "account_type": "bank", "opening_balance": "5000.00"},
    )
    assert account.status_code == 201, account.text
    today = date.today().isoformat()
    created = client.post(
        f"{API}/recurring",
        headers=token_headers,
        json={
            "account_id": account.json()["id"],
            "name": "Internet",
            "amount": "799.00",
            "category": "utilities",
            "start_date": today,
            "term_months": 3,
        },
    )
    assert created.status_code == 201, created.text
    payment_id = created.json()["id"]

    listed = client.get(f"{API}/recurring", headers=token_headers)
    assert listed.status_code == 200, listed.text
    assert listed.json()["data"][0]["occurrences_created"] == 1

    transactions = client.get(f"{API}/transactions", headers=token_headers)
    generated = [row for row in transactions.json()["data"] if row["recurring_payment_id"] == payment_id]
    assert len(generated) == 1
    assert generated[0]["amount"] == "799.00"

    paused = client.patch(
        f"{API}/recurring/{payment_id}",
        headers=token_headers,
        json={"status": "paused", "amount": "849.00"},
    )
    assert paused.status_code == 200, paused.text
    summary = client.get(f"{API}/recurring/summary", headers=token_headers)
    assert summary.status_code == 200, summary.text
    assert summary.json()["active_count"] == 0
    assert summary.json()["paused_count"] == 1


def test_recurring_term_months_sets_end_date(client, token_headers):
    account = client.post(
        f"{API}/accounts",
        headers=token_headers,
        json={"name": "Bank", "account_type": "bank", "opening_balance": "1000.00"},
    )
    start = date.today() + timedelta(days=1)
    created = client.post(
        f"{API}/recurring",
        headers=token_headers,
        json={
            "account_id": account.json()["id"],
            "name": "Phone instalment",
            "amount": "500.00",
            "category": "debt repayment",
            "start_date": start.isoformat(),
            "term_months": 24,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["end_date"] is not None
    assert created.json()["term_months"] == 24
