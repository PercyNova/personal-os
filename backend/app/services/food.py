from app.models import FoodItem, RecipeIngredient
from app.schemas.food import NutritionTotals


def nutrition_for_ingredients(
    ingredients: list[tuple[FoodItem, float]], servings: float = 1
) -> tuple[NutritionTotals, NutritionTotals]:
    totals = {
        "energy_kj": 0.0,
        "energy_kcal": 0.0,
        "protein_g": 0.0,
        "carbs_g": 0.0,
        "fat_g": 0.0,
        "fibre_g": 0.0,
    }
    for food, quantity_g in ingredients:
        factor = quantity_g / 100
        totals["energy_kj"] += food.energy_kj_per_100g * factor
        totals["protein_g"] += food.protein_g_per_100g * factor
        totals["carbs_g"] += food.carbs_g_per_100g * factor
        totals["fat_g"] += food.fat_g_per_100g * factor
        totals["fibre_g"] += food.fibre_g_per_100g * factor
    totals["energy_kcal"] = totals["energy_kj"] / 4.184
    per_serving = {key: value / servings for key, value in totals.items()}
    return (
        NutritionTotals(**{key: round(value, 2) for key, value in totals.items()}),
        NutritionTotals(**{key: round(value, 2) for key, value in per_serving.items()}),
    )
