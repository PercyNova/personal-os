import uuid

API = "/api/v1/journal"


def _dimensions(client, headers):
    return [d["id"] for d in client.get("/api/v1/dimensions", headers=headers).json()[:2]]


def test_achievement_lifecycle_by_month(client, token_headers):
    ids = _dimensions(client, token_headers)
    body = {"entry_type": "achievement", "title": "Swam", "entry_date": "2019-02-28", "dimension_ids": ids}
    made = client.post(API, headers=token_headers, json=body)
    assert made.status_code == 201, made.text
    assert made.json()["content"] == ""
    assert made.json()["ai_processing_allowed"] is False
    assert made.json()["created_at"][:4] != "2019"

    def month(start, end):
        return client.get(f"{API}/achievements?start={start}&end={end}", headers=token_headers).json()["data"]

    assert sorted(month("2019-02-01", "2019-02-28")[0]["dimension_ids"]) == sorted(ids)
    assert month("2019-03-01", "2019-03-31") == []
    url = f"{API}/{made.json()['id']}"
    edited = client.patch(url, headers=token_headers, json={"entry_date": "2019-03-01", "dimension_ids": ids[:1]})
    assert edited.status_code == 200, edited.text
    assert month("2019-03-01", "2019-03-31")[0]["dimension_ids"] == ids[:1]
    assert client.patch(url, headers=token_headers, json={"title": " "}).status_code == 422
    assert client.delete(url, headers=token_headers).status_code == 200
    assert client.get(url, headers=token_headers).status_code == 404


def test_rejects_unknown_dimension_and_missing_title(client, token_headers):
    body = {"entry_type": "achievement", "title": "x", "entry_date": "2019-01-01"}
    bad = {**body, "dimension_ids": [str(uuid.uuid4())]}
    assert client.post(API, headers=token_headers, json=bad).status_code == 422
    assert client.post(API, headers=token_headers, json={**body, "title": ""}).status_code == 422


def test_achievements_require_sign_in(client):
    assert client.get(f"{API}/achievements").status_code == 401


def test_reflection_persists_and_stays_out_of_journal(client, token_headers):
    url = f"{API}/reflections/2019-12"
    for text in ("first", "second"):
        assert client.put(url, headers=token_headers, json={"responses": {"proud": text}}).status_code == 200
    assert client.get(url, headers=token_headers).json() == {"responses": {"proud": "second"}}
    listed = client.get(API, headers=token_headers).json()["data"]
    assert all(e["entry_type"] != "monthly_reflection" for e in listed)
    assert client.get(f"{API}/reflections/2019-13", headers=token_headers).status_code == 422
