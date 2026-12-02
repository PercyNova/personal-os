from app.core.config import settings

EXPECTED_CODES = ["PHY", "INT", "PSY", "PRO", "FIN", "SOC", "LIF", "PUR"]


def test_eight_dimensions_are_seeded(client, token_headers):
    response = client.get(f"{settings.API_V1_STR}/dimensions", headers=token_headers)
    assert response.status_code == 200
    codes = [row["code"] for row in response.json()]
    assert codes == EXPECTED_CODES
    assert all(row["default_categories"] for row in response.json())


def test_numeric_assessment_requires_a_unit(client, token_headers, dimension_id):
    response = client.post(
        f"{settings.API_V1_STR}/assessments",
        headers=token_headers,
        json={
            "dimension_id": dimension_id,
            "assessment_type": "numeric",
            "score": 6,
        },
    )
    assert response.status_code == 422


def test_assessment_creation_and_history(client, token_headers, dimension_id):
    created = client.post(
        f"{settings.API_V1_STR}/assessments",
        headers=token_headers,
        json={
            "dimension_id": dimension_id,
            "assessment_type": "numeric",
            "score": 6,
            "unit": "1-10 self rating",
            "qualitative_notes": "Training is inconsistent.",
        },
    )
    assert created.status_code == 201, created.text
    assessment = created.json()

    revised = client.post(
        f"{settings.API_V1_STR}/assessments/{assessment['id']}/revise",
        headers=token_headers,
        json={"score": 7, "reason": "Corrected after reviewing training log"},
    )
    assert revised.status_code == 200, revised.text
    assert revised.json()["score"] == 7

    history = client.get(
        f"{settings.API_V1_STR}/dimensions/PHY/assessments?include_superseded=true",
        headers=token_headers,
    )
    assert history.status_code == 200
    rows = history.json()["data"]
    original = next(row for row in rows if row["id"] == assessment["id"])
    assert original["status"] == "superseded"
    assert original["superseded_by_id"] == revised.json()["id"]
    assert original["score"] == 6

    active = client.get(
        f"{settings.API_V1_STR}/dimensions/PHY/assessments", headers=token_headers
    )
    assert [row["id"] for row in active.json()["data"]] == [revised.json()["id"]]


def test_assessment_revision_requires_reason(client, token_headers, dimension_id):
    created = client.post(
        f"{settings.API_V1_STR}/assessments",
        headers=token_headers,
        json={
            "dimension_id": dimension_id,
            "assessment_type": "qualitative",
            "qualitative_notes": "Baseline note",
        },
    )
    response = client.post(
        f"{settings.API_V1_STR}/assessments/{created.json()['id']}/revise",
        headers=token_headers,
        json={"score": 5},
    )
    assert response.status_code == 422
