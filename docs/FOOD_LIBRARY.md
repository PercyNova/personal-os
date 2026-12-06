# Food Library

The first Fitness module stores reusable food ingredients and recipes inside the existing Personal OS database.

## User experience

- **Ingredients:** add, search and categorise foods, including brand and nutrition provenance.
- **Nutrition basis:** energy is stored in kJ per 100 g; the API also returns kcal per 100 g. Protein, carbohydrates, fat and fibre are stored in grams per 100 g.
- **Recipes:** select saved ingredients, enter gram quantities, set servings and save a reusable meal under breakfast, lunch, supper, snack or other.
- **Calculated nutrition:** recipe totals and per-serving values are calculated from the saved ingredient records. They are not manually re-entered.
- **Source transparency:** nutrition source is recorded as manual, packaging label, database or AI estimate. An estimate is explicitly labelled; it is not represented as verified label data.
- **Privacy:** every ingredient and recipe belongs to the authenticated user. Recipes can only reference that user's active food records.

## Data model

- `food_items`: a user's reusable ingredients and per-100-g nutrition.
- `recipes`: a user's reusable meal definitions and serving count.
- `recipe_ingredients`: the food record, gram quantity and display order used by a recipe.

The tables are added by the reversible Alembic migration `20261206food`.

## API

- `GET /api/v1/food/items` — list/search ingredients; optional `search`, `category`, `include_archived`.
- `POST /api/v1/food/items` — create an ingredient.
- `PATCH /api/v1/food/items/{food_id}` — update or archive an ingredient.
- `GET /api/v1/food/recipes` — list/search recipes.
- `POST /api/v1/food/recipes` — create a recipe with ingredient IDs and gram quantities.
- `GET /api/v1/food/recipes/{recipe_id}` — read one recipe and calculated nutrition.
- `PATCH /api/v1/food/recipes/{recipe_id}/archive` — archive a recipe.

All endpoints require authentication.

## Deliberately deferred

Weekly meal scheduling, swapping meals, household-cooked meals, leftovers, daily intake logging and the nutrition dashboard will use these records in later milestones. External food-database lookup is also deferred until a suitable South African source and its licensing/API terms have been verified. The app currently supports transparent manual entry and source attribution rather than silently inventing values.
