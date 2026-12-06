export interface FoodItem {
  id: string
  name: string
  brand: string | null
  category: string
  energy_kj_per_100g: number
  energy_kcal_per_100g: number
  protein_g_per_100g: number
  carbs_g_per_100g: number
  fat_g_per_100g: number
  fibre_g_per_100g: number
  source_type: string
  source_name: string | null
  source_url: string | null
  is_archived: boolean
  notes: string | null
  created_at: string
}

export interface RecipeIngredient {
  id: string
  food_item_id: string
  food_name: string
  quantity_g: number
  notes: string | null
}

export interface NutritionTotals {
  energy_kj: number
  energy_kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fibre_g: number
}

export interface FoodRecipe {
  id: string
  title: string
  description: string | null
  instructions: string | null
  category: string
  servings: number
  is_archived: boolean
  ingredients: RecipeIngredient[]
  nutrition_total: NutritionTotals
  nutrition_per_serving: NutritionTotals
  created_at: string
}
