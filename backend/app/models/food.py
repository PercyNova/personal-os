import uuid

from sqlalchemy import Column, UniqueConstraint
from sqlmodel import Field

from app.models.base import BaseTable


class FoodItem(BaseTable, table=True):
    __tablename__ = "food_items"
    __table_args__ = (
        UniqueConstraint("user_id", "name", "brand", name="uq_food_item_user_name_brand"),
    )

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    name: str = Field(max_length=180, index=True)
    brand: str | None = Field(default=None, max_length=120)
    category: str = Field(default="other", max_length=40, index=True)
    energy_kj_per_100g: float = Field(ge=0)
    protein_g_per_100g: float = Field(default=0, ge=0)
    carbs_g_per_100g: float = Field(default=0, ge=0)
    fat_g_per_100g: float = Field(default=0, ge=0)
    fibre_g_per_100g: float = Field(default=0, ge=0)
    source_type: str = Field(default="manual", max_length=24)
    source_name: str | None = Field(default=None, max_length=120)
    source_url: str | None = Field(default=None, max_length=500)
    is_archived: bool = False
    notes: str | None = None


class Recipe(BaseTable, table=True):
    __tablename__ = "recipes"

    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    title: str = Field(max_length=180, index=True)
    description: str | None = None
    instructions: str | None = None
    category: str = Field(default="other", max_length=40, index=True)
    servings: float = Field(default=1, gt=0)
    is_archived: bool = False


class RecipeIngredient(BaseTable, table=True):
    __tablename__ = "recipe_ingredients"

    recipe_id: uuid.UUID = Field(foreign_key="recipes.id", ondelete="CASCADE", index=True)
    food_item_id: uuid.UUID = Field(foreign_key="food_items.id", ondelete="RESTRICT", index=True)
    quantity_g: float = Field(gt=0)
    position: int = Field(default=0, ge=0)
    notes: str | None = None
