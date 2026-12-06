from fastapi.testclient import TestClient


def test_food_library_create_list_and_recipe(client: TestClient, user_token_headers: dict):
    headers = user_token_headers
    food = client.post(
        "/api/v1/food/items",
        headers=headers,
        json={
            "name": "Rolled oats",
            "category": "grains",
            "energy_kj_per_100g": 1600,
            "protein_g_per_100g": 13.5,
            "carbs_g_per_100g": 60,
            "fat_g_per_100g": 7,
            "fibre_g_per_100g": 10,
            "source_type": "manual",
        },
    )
    assert food.status_code == 201
    food_data = food.json()
    assert food_data["energy_kcal_per_100g"] == 382.41

    listed = client.get("/api/v1/food/items?search=oats", headers=headers)
    assert listed.status_code == 200
    assert listed.json()["count"] == 1

    recipe = client.post(
        "/api/v1/food/recipes",
        headers=headers,
        json={
            "title": "Simple oats",
            "servings": 2,
            "ingredients": [{"food_item_id": food_data["id"], "quantity_g": 100}],
        },
    )
    assert recipe.status_code == 201
    result = recipe.json()
    assert result["nutrition_total"]["energy_kj"] == 1600
    assert result["nutrition_per_serving"]["energy_kj"] == 800


def test_food_items_are_private(client: TestClient, user_token_headers: dict):
    response = client.get("/api/v1/food/items", headers=user_token_headers)
    assert response.status_code == 200
    assert response.json()["count"] == 0
