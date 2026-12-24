from datetime import UTC, datetime

API = "/api/v1/finance"


def test_finance_ledger_excludes_transfers_from_spending(client, token_headers):
    bank = client.post(f"{API}/accounts", headers=token_headers, json={"name":"Main bank","account_type":"bank","opening_balance":"10000.00"})
    savings = client.post(f"{API}/accounts", headers=token_headers, json={"name":"Travel savings","account_type":"savings","opening_balance":"1000.00"})
    assert bank.status_code == 201, bank.text
    assert savings.status_code == 201, savings.text
    now = datetime.now(UTC).isoformat()
    transfer = client.post(f"{API}/transactions", headers=token_headers, json={"account_id":bank.json()["id"],"destination_account_id":savings.json()["id"],"transaction_type":"transfer","amount":"500.00","category":"savings","occurred_at":now})
    assert transfer.status_code == 201, transfer.text
    expense = client.post(f"{API}/transactions", headers=token_headers, json={"account_id":bank.json()["id"],"transaction_type":"expense","amount":"250.00","category":"groceries","merchant":"Shop","occurred_at":now})
    assert expense.status_code == 201, expense.text
    overview = client.get(f"{API}/overview", headers=token_headers)
    assert overview.status_code == 200, overview.text
    assert overview.json()["month_spending"] == "250.00"
    assert overview.json()["total_assets"] == "10750.00"
    accounts = client.get(f"{API}/accounts", headers=token_headers)
    by_name = {a["name"]: a for a in accounts.json()["data"]}
    assert by_name["Main bank"]["current_balance"] == "9250.00"
    assert by_name["Travel savings"]["current_balance"] == "1500.00"


def test_finance_budget_tracks_expenses_and_refunds(client, token_headers):
    bank = client.post(f"{API}/accounts", headers=token_headers, json={"name":"Budget test bank","account_type":"bank","opening_balance":"5000.00"})
    assert bank.status_code == 201, bank.text
    now = datetime.now(UTC)
    month_start = now.date().replace(day=1).isoformat()
    expense = client.post(f"{API}/transactions", headers=token_headers, json={
        "account_id": bank.json()["id"], "transaction_type": "expense",
        "amount": "300.00", "category": "groceries", "occurred_at": now.isoformat(),
    })
    assert expense.status_code == 201, expense.text
    budget = client.post(f"{API}/budgets", headers=token_headers, json={
        "category": "Groceries", "month_start": month_start,
        "amount": "500.00", "rollover_enabled": False,
    })
    assert budget.status_code == 201, budget.text
    summary = client.get(f"{API}/budgets?month_start={month_start}", headers=token_headers)
    assert summary.status_code == 200, summary.text
    row = summary.json()["budgets"][0]
    assert row["spent"] == "300.00"
    assert row["remaining"] == "200.00"
    refund = client.post(f"{API}/transactions", headers=token_headers, json={
        "account_id": bank.json()["id"], "transaction_type": "refund",
        "amount": "50.00", "category": "groceries", "occurred_at": now.isoformat(),
    })
    assert refund.status_code == 201, refund.text
    updated = client.get(f"{API}/budgets?month_start={month_start}", headers=token_headers)
    assert updated.json()["budgets"][0]["spent"] == "250.00"
    assert updated.json()["budgets"][0]["remaining"] == "250.00"
