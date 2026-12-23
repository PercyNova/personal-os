from app.api.routes import food as food_routes
from app.services.food_reference import _map_product


def test_map_open_food_facts_product_normalizes_nutrition():
    result = _map_product(
        {
            "code": "6001234567890",
            "product_name": "Test maize meal",
            "brands": "Example",
            "nutriments": {
                "energy-kcal_100g": 360,
                "proteins_100g": 8.5,
                "carbohydrates_100g": 78,
                "fat_100g": 1.2,
            },
            "countries_tags": ["en:south-africa"],
        }
    )

    assert result is not None
    assert result["barcode"] == "6001234567890"
    assert result["name"] == "Test maize meal"
    assert result["energy_kj_per_100g"] == 1506.24
    assert result["energy_kcal_per_100g"] == 360
    assert result["fibre_g_per_100g"] is None
    assert result["source_license"] == "ODbL-1.0"


def test_reference_search_returns_results_without_saving(
    client, token_headers, monkeypatch
):
    async def fake_search(term, page, page_size):
        assert term == "maize meal"
        assert page == 1
        assert page_size == 12
        return {
            "data": [
                {
                    "barcode": "6001234567890",
                    "name": "Test maize meal",
                    "brand": "Example",
                    "quantity": "1 kg",
                    "energy_kj_per_100g": 1500,
                    "energy_kcal_per_100g": 358.51,
                    "protein_g_per_100g": 8.5,
                    "carbs_g_per_100g": 78,
                    "fat_g_per_100g": 1.2,
                    "fibre_g_per_100g": None,
                    "countries": ["en:south-africa"],
                    "image_url": None,
                    "source": "Open Food Facts",
                    "source_license": "ODbL-1.0",
                    "source_url": "https://world.openfoodfacts.org/product/6001234567890",
                }
            ],
            "count": 1,
            "page": 1,
            "page_count": 1,
            "page_size": 12,
            "source": "Open Food Facts",
            "source_license": "ODbL-1.0",
            "attribution": "Open Food Facts contributors",
        }

    monkeypatch.setattr(food_routes, "search_open_food_facts", fake_search)
    response = client.post(
        "/api/v1/food/reference-search",
        json={"query": "maize meal"},
        headers=token_headers,
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["count"] == 1
    assert payload["data"][0]["barcode"] == "6001234567890"
    assert payload["data"][0]["fibre_g_per_100g"] is None
    assert payload["attribution"] == "Open Food Facts contributors"


def test_reference_search_rejects_short_query(client, token_headers):
    response = client.post(
        "/api/v1/food/reference-search",
        json={"query": "a"},
        headers=token_headers,
    )

    assert response.status_code == 422
