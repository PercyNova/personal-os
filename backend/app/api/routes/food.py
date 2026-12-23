import httpx
import uuid

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import Session, select

from app.api.deps import CurrentUser, SessionDep, commit, owned
from app.models import FoodItem, Recipe, RecipeIngredient
from app.schemas.common import Message, Page
from app.schemas.food import (
    FoodItemCreate,
    FoodItemPublic,
    FoodItemUpdate,
    FoodReferenceSearchPage,
    RecipeCreate,
    RecipeIngredientPublic,
    RecipePublic,
)
from app.services import audit
from app.services.food import nutrition_for_ingredients
from app.services.food_reference import search_open_food_facts

router = APIRouter(prefix="/food", tags=["food"])


def _food_public(food: FoodItem) -> FoodItemPublic:
    return FoodItemPublic(
        **{
            **food.model_dump(),
            "energy_kcal_per_100g": round(food.energy_kj_per_100g / 4.184, 2),
        }
    )


def _recipe_public(session: Session, recipe: Recipe) -> RecipePublic:
    rows = session.exec(
        select(RecipeIngredient, FoodItem)
        .join(FoodItem, FoodItem.id == RecipeIngredient.food_item_id)
        .where(RecipeIngredient.recipe_id == recipe.id)
        .order_by(RecipeIngredient.position)
    ).all()
    pairs = [(food, ingredient.quantity_g) for ingredient, food in rows]
    total, per_serving = nutrition_for_ingredients(pairs, recipe.servings)
    ingredients = [
        RecipeIngredientPublic(
            id=ingredient.id,
            food_item_id=food.id,
            food_name=food.name,
            quantity_g=ingredient.quantity_g,
            notes=ingredient.notes,
        )
        for ingredient, food in rows
    ]
    return RecipePublic(
        **recipe.model_dump(),
        ingredients=ingredients,
        nutrition_total=total,
        nutrition_per_serving=per_serving,
    )


@router.get("/items", response_model=Page[FoodItemPublic])
def list_food_items(
    session: SessionDep,
    current_user: CurrentUser,
    search: str | None = Query(default=None, max_length=120),
    category: str | None = None,
    include_archived: bool = False,
) -> Page[FoodItemPublic]:
    statement = select(FoodItem).where(FoodItem.user_id == current_user.id)
    if not include_archived:
        statement = statement.where(FoodItem.is_archived == False)  # noqa: E712
    if search:
        statement = statement.where(FoodItem.name.ilike(f"%{search.strip()}%"))
    if category:
        statement = statement.where(FoodItem.category == category)
    rows = session.exec(statement.order_by(FoodItem.name)).all()
    return Page(data=[_food_public(row) for row in rows], count=len(rows))


@router.post("/items", response_model=FoodItemPublic, status_code=201)
def create_food_item(
    *, session: SessionDep, current_user: CurrentUser, payload: FoodItemCreate
) -> FoodItemPublic:
    duplicate = session.exec(
        select(FoodItem).where(
            FoodItem.user_id == current_user.id,
            FoodItem.name == payload.name.strip(),
            FoodItem.brand == payload.brand,
        )
    ).first()
    if duplicate:
        raise HTTPException(status_code=409, detail="This food and brand already exist")
    food = FoodItem(user_id=current_user.id, **payload.model_dump())
    audit.record(
        session=session, user=current_user, entity_type="food_item",
        entity_id=food.id, action="create",
    )
    commit(session, food)
    return _food_public(food)


@router.patch("/items/{food_id}", response_model=FoodItemPublic)
def update_food_item(
    food_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser,
    payload: FoodItemUpdate,
) -> FoodItemPublic:
    food = owned(session, FoodItem, food_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(food, key, value)
    audit.record(
        session=session, user=current_user, entity_type="food_item",
        entity_id=food.id, action="update", payload={"fields": sorted(data)},
    )
    commit(session, food)
    return _food_public(food)


@router.get("/recipes", response_model=Page[RecipePublic])
def list_recipes(
    session: SessionDep, current_user: CurrentUser,
    search: str | None = Query(default=None, max_length=120),
    include_archived: bool = False,
) -> Page[RecipePublic]:
    statement = select(Recipe).where(Recipe.user_id == current_user.id)
    if not include_archived:
        statement = statement.where(Recipe.is_archived == False)  # noqa: E712
    if search:
        statement = statement.where(Recipe.title.ilike(f"%{search.strip()}%"))
    rows = session.exec(statement.order_by(Recipe.title)).all()
    return Page(data=[_recipe_public(session, row) for row in rows], count=len(rows))


@router.post("/recipes", response_model=RecipePublic, status_code=201)
def create_recipe(
    *, session: SessionDep, current_user: CurrentUser, payload: RecipeCreate
) -> RecipePublic:
    food_ids = [item.food_item_id for item in payload.ingredients]
    foods = session.exec(
        select(FoodItem).where(
            FoodItem.user_id == current_user.id,
            FoodItem.id.in_(food_ids),
            FoodItem.is_archived == False,  # noqa: E712
        )
    ).all()
    if len(foods) != len(food_ids):
        raise HTTPException(status_code=404, detail="One or more ingredients were not found")
    recipe = Recipe(
        user_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description,
        instructions=payload.instructions,
        category=payload.category,
        servings=payload.servings,
    )
    session.add(recipe)
    session.flush()
    for position, ingredient in enumerate(payload.ingredients):
        session.add(
            RecipeIngredient(
                recipe_id=recipe.id,
                food_item_id=ingredient.food_item_id,
                quantity_g=ingredient.quantity_g,
                position=position,
                notes=ingredient.notes,
            )
        )
    audit.record(
        session=session, user=current_user, entity_type="recipe",
        entity_id=recipe.id, action="create",
    )
    session.commit()
    session.refresh(recipe)
    return _recipe_public(session, recipe)


@router.get("/recipes/{recipe_id}", response_model=RecipePublic)
def read_recipe(
    recipe_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> RecipePublic:
    recipe = owned(session, Recipe, recipe_id, current_user)
    return _recipe_public(session, recipe)


@router.patch("/recipes/{recipe_id}/archive", response_model=Message)
def archive_recipe(
    recipe_id: uuid.UUID, *, session: SessionDep, current_user: CurrentUser
) -> Message:
    recipe = owned(session, Recipe, recipe_id, current_user)
    recipe.is_archived = True
    commit(session, recipe)
    return Message(message="Recipe archived")


@router.get("/reference-search", response_model=FoodReferenceSearchPage)
async def search_reference_foods(
    current_user: CurrentUser,
    query: str = Query(min_length=2, max_length=100),
    page: int = Query(default=1, ge=1, le=100),
    page_size: int = Query(default=12, ge=1, le=24),
) -> FoodReferenceSearchPage:
    """Search external reference foods without adding them to the user's library."""
    try:
        result = await search_open_food_facts(query.strip(), page, page_size)
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail="The food reference service is temporarily unavailable",
        ) from exc
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(
            status_code=502,
            detail="The food reference service returned an invalid response",
        ) from exc
    return FoodReferenceSearchPage(**result)
