from fastapi.testclient import TestClient


def test_settings_page_visibility_is_persisted(
    client: TestClient, token_headers: dict[str, str]
):
    response = client.get("/api/v1/settings", headers=token_headers)
    assert response.status_code == 200
    assert response.json()["hidden_pages"] == ["food"]

    updated = client.patch(
        "/api/v1/settings",
        headers=token_headers,
        json={"hidden_pages": ["food", "fitness"]},
    )
    assert updated.status_code == 200
    assert updated.json()["hidden_pages"] == ["food", "fitness"]

    reloaded = client.get("/api/v1/settings", headers=token_headers)
    assert reloaded.status_code == 200
    assert reloaded.json()["hidden_pages"] == ["food", "fitness"]
