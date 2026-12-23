import uuid
from datetime import datetime

from pydantic import Field, model_validator
from sqlmodel import SQLModel

from app.schemas.common import Schema


class FoodItemCreate(SQLModel):
    name: str = Field(min_length=1, max_length=180)
    brand: str | None = Field(default=None, max_length=120)
    category: str = Field(default="other", max_length=40)
    energy_kj_per_100g: float = Field(ge=0)
    protein_g_per_100g: float = Field(default=0, ge=0)
    carbs_g_per_100g: float = Field(default=0, ge=0)
    fat_g_per_100g: float = Field(default=0, ge=0)
    fibre_g_per_100g: float = Field(default=0, ge=0)
    source_type: str = Field(default="manual", pattern="^(manual|label|database|ai_estimate)$")
    source_name: str | None = Field(default=None, max_length=120)
    source_url: str | None = Field(default=None, max_length=500)
    notes: str | None = None


class FoodItemUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=180)
    brand: str | None = Field(default=None, max_length=120)
    category: str | None = Field(default=None, max_length=40)
    energy_kj_per_100g: float | None = Field(default=None, ge=0)
    protein_g_per_100g: float | None = Field(default=None, ge=0)
    carbs_g_per_100g: float | None = Field(default=None, ge=0)
    fat_g_per_100g: float | None = Field(default=None, ge=0)
    fibre_g_per_100g: float | None = Field(default=None, ge=0)
    source_type: str | None = Field(default=None, pattern="^(manual|label|database|ai_estimate)$")
    source_name: str | None = Field(default=None, max_length=120)
    source_url: str | None = Field(default=None, max_length=500)
    is_archived: bool | None = None
    notes: str | None = None


class FoodItemPublic(Schema):
    id: uuid.UUID
    name: str
    brand: str | None
    category: str
    energy_kj_per_100g: float
    energy_kcal_per_100g: float
    protein_g_per_100g: float
    carbs_g_per_100g: float
    fat_g_per_100g: float
    fibre_g_per_100g: float
    source_type: str
    source_name: str | None
    source_url: str | None
    is_archived: bool
    notes: str | None
    created_at: datetime



class FoodReferenceSearchRequest(SQLModel):
    query: str = Field(min_length=2, max_length=100)
    page: int = Field(default=1, ge=1, le=100)
    page_size: int = Field(default=12, ge=1, le=24)


class FoodReferenceSearchResult(SQLModel):
    barcode: str
    name: str
    brand: str | None = None
    quantity: str | None = None
    energy_kj_per_100g: float | None = None
    energy_kcal_per_100g: float | None = None
    protein_g_per_100g: float | None = None
    carbs_g_per_100g: float | None = None
    fat_g_per_100g: float | None = None
    fibre_g_per_100g: float | None = None
    countries: list[str] = Field(default_factory=list)
    image_url: str | None = None
    source: str
    source_license: str
    source_url: str


class FoodReferenceSearchPage(SQLModel):
    data: list[FoodReferenceSearchResult]
    count: int
    page: int
    page_count: int
    page_size: int
    source: str
    source_license: str
    attribution: str

class RecipeIngredientCreate(SQLModel):
    food_item_id: uuid.UUID
    quantity_g: float = Field(gt=0)
    notes: str | None = None


class RecipeCreate(SQLModel):
    title: str = Field(min_length=1, max_length=180)
    description: str | None = None
    instructions: str | None = None
    category: str = Field(default="other", max_length=40)
    servings: float = Field(default=1, gt=0)
    ingredients: list[RecipeIngredientCreate] = Field(min_length=1)

    @model_validator(mode="after")
    def _unique_foods(self):
        ids = [item.food_item_id for item in self.ingredients]
        if len(ids) != len(set(ids)):
            raise ValueError("Combine duplicate ingredients into one quantity")
        return self


class RecipeIngredientPublic(SQLModel):
    id: uuid.UUID
    food_item_id: uuid.UUID
    food_name: str
    quantity_g: float
    notes: str | None


class NutritionTotals(SQLModel):
    energy_kj: float
    energy_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fibre_g: float


class RecipePublic(Schema):
    id: uuid.UUID
    title: str
    description: str | None
    instructions: str | None
    category: str
    servings: float
    is_archived: bool
    ingredients: list[RecipeIngredientPublic]
    nutrition_total: NutritionTotals
    nutrition_per_serving: NutritionTotals
    created_at: datetime
