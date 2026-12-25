from datetime import UTC, datetime

from fastapi.testclient import TestClient


def test_record_month_once(client: TestClient, token_headers: dict[str, str]) -> None:
    base = "/api/v1/finance/accounts"
    account = client.post(base, headers=token_headers, json={"name": "Trip", "account_type": "savings"}).json()
    url = f"{base}/{account['id']}/savings-plan"
    assert client.put(url, headers=token_headers, json={"target": "1000", "monthly": "250"}).status_code == 204
    month = {"month": datetime.now(UTC).strftime("%Y-%m")}
    assert client.post(f"{url}/record", headers=token_headers, json=month).status_code == 204
    assert client.post(f"{url}/record", headers=token_headers, json=month).status_code == 400
    rows = client.get(base, headers=token_headers).json()["data"]
    assert float(next(r for r in rows if r["id"] == account["id"])["current_balance"]) == 250
