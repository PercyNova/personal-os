import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Apple, BookOpen, ExternalLink, Plus, Search } from "lucide-react"
import { toast } from "sonner"

import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionCard,
} from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { Page } from "@/types/api"
import type { FoodItem, FoodRecipe, FoodReferenceProduct, FoodReferenceSearchPage } from "@/types/food"

const FOOD_CATEGORIES = ["protein", "dairy", "grains", "fruit", "vegetables", "fats", "pantry", "other"]
const MEAL_CATEGORIES = ["breakfast", "lunch", "supper", "snack", "other"]

const numberValue = (value: string) => (value.trim() === "" ? 0 : Number(value))

export function FoodPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<"foods" | "recipes">("foods")
  const [search, setSearch] = useState("")
  const [referenceSearch, setReferenceSearch] = useState("")
  const [referenceQuery, setReferenceQuery] = useState("")
  const [referencePage, setReferencePage] = useState(1)
  const [savingBarcode, setSavingBarcode] = useState<string | null>(null)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setReferenceQuery(referenceSearch.trim())
      setReferencePage(1)
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [referenceSearch])
  const [name, setName] = useState("")
  const [brand, setBrand] = useState("")
  const [foodCategory, setFoodCategory] = useState("other")
  const [energy, setEnergy] = useState("")
  const [protein, setProtein] = useState("")
  const [carbs, setCarbs] = useState("")
  const [fat, setFat] = useState("")
  const [fibre, setFibre] = useState("")
  const [sourceType, setSourceType] = useState("manual")
  const [sourceName, setSourceName] = useState("")
  const [recipeTitle, setRecipeTitle] = useState("")
  const [recipeCategory, setRecipeCategory] = useState("breakfast")
  const [servings, setServings] = useState("1")
  const [description, setDescription] = useState("")
  const [instructions, setInstructions] = useState("")
  const [quantities, setQuantities] = useState<Record<string, string>>({})

  const foods = useQuery({
    queryKey: ["food-items", tab, search],
    queryFn: async () =>
      (await api.get<Page<FoodItem>>("/food/items", { params: { search: tab === "foods" ? search || undefined : undefined } })).data,
  })
  const referenceFoods = useQuery({
    queryKey: ["food-reference-search", referenceQuery, referencePage],
    queryFn: async () =>
      (await api.post<FoodReferenceSearchPage>("/food/reference-search", {
        query: referenceQuery,
        page: referencePage,
        page_size: 12,
      })).data,
    enabled: tab === "foods" && referenceQuery.length >= 2,
    staleTime: 30_000,
  })

  const recipes = useQuery({
    queryKey: ["food-recipes", tab, search],
    queryFn: async () =>
      (await api.get<Page<FoodRecipe>>("/food/recipes", { params: { search: tab === "recipes" ? search || undefined : undefined } })).data,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["food-items"] })
    queryClient.invalidateQueries({ queryKey: ["food-recipes"] })
  }

  const createFood = useMutation({
    mutationFn: async () =>
      api.post<FoodItem>("/food/items", {
        name: name.trim(),
        brand: brand.trim() || null,
        category: foodCategory,
        energy_kj_per_100g: numberValue(energy),
        protein_g_per_100g: numberValue(protein),
        carbs_g_per_100g: numberValue(carbs),
        fat_g_per_100g: numberValue(fat),
        fibre_g_per_100g: numberValue(fibre),
        source_type: sourceType,
        source_name: sourceName.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Food saved to your library")
      setName("")
      setBrand("")
      setEnergy("")
      setProtein("")
      setCarbs("")
      setFat("")
      setFibre("")
      setSourceName("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const saveReferenceFood = useMutation({
    mutationFn: async (product: FoodReferenceProduct) => {
      if (product.energy_kj_per_100g == null) {
        throw new Error("This product has no recorded energy value, so it cannot be saved yet.")
      }
      const missing = [
        product.protein_g_per_100g == null ? "protein" : null,
        product.carbs_g_per_100g == null ? "carbohydrates" : null,
        product.fat_g_per_100g == null ? "fat" : null,
        product.fibre_g_per_100g == null ? "fibre" : null,
      ].filter(Boolean)
      return api.post<FoodItem>("/food/items", {
        name: product.name,
        brand: product.brand,
        category: "other",
        energy_kj_per_100g: product.energy_kj_per_100g,
        protein_g_per_100g: product.protein_g_per_100g ?? 0,
        carbs_g_per_100g: product.carbs_g_per_100g ?? 0,
        fat_g_per_100g: product.fat_g_per_100g ?? 0,
        fibre_g_per_100g: product.fibre_g_per_100g ?? 0,
        source_type: "database",
        source_name: "Open Food Facts (ODbL-1.0)",
        source_url: product.source_url,
        notes: [
          `Barcode: ${product.barcode}`,
          product.quantity ? `Pack size: ${product.quantity}` : null,
          missing.length ? `Source did not report: ${missing.join(", ")}. Stored as 0 because the current personal food schema requires numeric values; verify before relying on these macros.` : null,
        ].filter(Boolean).join(" "),
      })
    },
    onMutate: (product) => setSavingBarcode(product.barcode),
    onSuccess: () => {
      toast.success("Food saved to your library")
      queryClient.invalidateQueries({ queryKey: ["food-items"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setSavingBarcode(null),
  })

  const createRecipe = useMutation({
    mutationFn: async () => {
      const ingredients = Object.entries(quantities)
        .filter(([, quantity]) => numberValue(quantity) > 0)
        .map(([food_item_id, quantity]) => ({
          food_item_id,
          quantity_g: numberValue(quantity),
        }))
      return api.post("/food/recipes", {
        title: recipeTitle.trim(),
        category: recipeCategory,
        servings: numberValue(servings),
        description: description.trim() || null,
        instructions: instructions.trim() || null,
        ingredients,
      })
    },
    onSuccess: () => {
      toast.success("Recipe saved")
      setRecipeTitle("")
      setDescription("")
      setInstructions("")
      setServings("1")
      setQuantities({})
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const selectedCount = useMemo(
    () => Object.values(quantities).filter((value) => numberValue(value) > 0).length,
    [quantities],
  )

  function submitFood(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || numberValue(energy) < 0) return
    createFood.mutate()
  }

  function submitRecipe(event: FormEvent) {
    event.preventDefault()
    if (!recipeTitle.trim() || numberValue(servings) <= 0 || selectedCount === 0) {
      toast.error("Add a recipe name, servings and at least one ingredient with a quantity.")
      return
    }
    createRecipe.mutate()
  }

  return (
    <>
      <PageHeader
        title="Food Library"
        description="Build your own reusable catalogue of ingredients and meals. Nutrition values are stored with their source, and recipe totals are calculated from ingredient quantities."
      />

      <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-2 rounded-lg border bg-muted/40 p-1 sm:inline-flex sm:w-auto">
          <Button size="sm" variant={tab === "foods" ? "default" : "ghost"} onClick={() => setTab("foods")}>
            <Apple className="mr-1 size-4" /> Ingredients
          </Button>
          <Button size="sm" variant={tab === "recipes" ? "default" : "ghost"} onClick={() => setTab("recipes")}>
            <BookOpen className="mr-1 size-4" /> Recipes
          </Button>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="text-muted-foreground absolute left-3 top-2.5 size-4" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder={tab === "foods" ? "Search ingredients" : "Search recipes"} />
        </div>
      </div>

      {tab === "foods" ? (
        <>
          <SectionCard title="Find foods online" description="Search the Open Food Facts community database. Check the product and nutrition values against its packaging before saving.">
            <div className="space-y-3">
              <div className="relative">
                <Search className="text-muted-foreground absolute left-3 top-2.5 size-4" />
                <Input
                  value={referenceSearch}
                  onChange={(event) => setReferenceSearch(event.target.value)}
                  className="pl-9"
                  placeholder="Search products, brands or foods (e.g. maize meal)"
                  aria-label="Search foods online"
                />
              </div>
              {referenceSearch.trim().length > 0 && referenceSearch.trim().length < 2 ? (
                <p className="text-muted-foreground text-xs">Enter at least 2 characters to search.</p>
              ) : null}
              {referenceFoods.isFetching ? <Loading rows={2} /> : null}
              {referenceFoods.error ? <ErrorState message={errorMessage(referenceFoods.error)} /> : null}
              {referenceFoods.data && referenceFoods.data.data.length === 0 ? (
                <EmptyState title="No matching products" description="Try a shorter product name or search by brand." />
              ) : null}
              {referenceFoods.data?.data.length ? (
                <>
                  <div className="divide-y rounded-lg border">
                    {referenceFoods.data.data.map((product) => {
                      const hasEnergy = product.energy_kj_per_100g != null
                      const missingMacros = [
                        product.protein_g_per_100g == null ? "protein" : null,
                        product.carbs_g_per_100g == null ? "carbs" : null,
                        product.fat_g_per_100g == null ? "fat" : null,
                        product.fibre_g_per_100g == null ? "fibre" : null,
                      ].filter(Boolean)
                      return (
                        <div key={product.barcode} className="flex min-w-0 flex-col gap-3 p-3 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            {product.image_url ? (
                              <img src={product.image_url} alt="" loading="lazy" className="size-14 shrink-0 rounded-md border bg-muted object-contain" />
                            ) : (
                              <div className="flex size-14 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground"><Apple className="size-5" /></div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="font-medium">{product.name}</p>
                              <p className="text-muted-foreground text-xs">{[product.brand, product.quantity, product.countries.some((country) => country.includes("south-africa")) ? "South Africa" : null].filter(Boolean).join(" · ") || "Brand and origin not listed"}</p>
                              <p className="mt-1 text-xs tabular-nums">
                                {hasEnergy ? `${Math.round(product.energy_kj_per_100g!)} kJ / 100 g` : "Energy not reported"}
                                {" · "}P {product.protein_g_per_100g ?? "—"} g
                                {" · "}C {product.carbs_g_per_100g ?? "—"} g
                                {" · "}F {product.fat_g_per_100g ?? "—"} g
                                {" · "}Fibre {product.fibre_g_per_100g ?? "—"} g
                              </p>
                              {missingMacros.length ? <p className="text-muted-foreground mt-1 text-[11px]">Incomplete nutrition data: {missingMacros.join(", ")}.</p> : null}
                              <a href={product.source_url} target="_blank" rel="noreferrer" className="text-primary mt-1 inline-flex items-center gap-1 text-xs hover:underline">
                                Open Food Facts <ExternalLink className="size-3" />
                              </a>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!hasEnergy || saveReferenceFood.isPending}
                            onClick={() => saveReferenceFood.mutate(product)}
                            className="w-full shrink-0 sm:w-auto"
                          >
                            <Plus className="mr-1 size-4" />
                            {savingBarcode === product.barcode ? "Saving…" : "Add to library"}
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-muted-foreground text-xs">Source: {referenceFoods.data.attribution} · {referenceFoods.data.source_license}</p>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" disabled={referencePage <= 1 || referenceFoods.isFetching} onClick={() => setReferencePage((page) => page - 1)}>Previous</Button>
                      <span className="text-muted-foreground text-xs tabular-nums">{referenceFoods.data.page} / {Math.max(referenceFoods.data.page_count, 1)}</span>
                      <Button size="sm" variant="outline" disabled={referencePage >= referenceFoods.data.page_count || referenceFoods.isFetching} onClick={() => setReferencePage((page) => page + 1)}>Next</Button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard title="Add an ingredient" description="Enter nutrition per 100 g. Use the package label where available; estimates should be marked as such.">
            <form onSubmit={submitFood} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="food-name">Food name</Label>
                <Input id="food-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Rolled oats" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-brand">Brand (optional)</Label>
                <Input id="food-brand" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="Brand name" />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={foodCategory} onValueChange={setFoodCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{FOOD_CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-energy">Energy (kJ / 100 g)</Label>
                <Input id="food-energy" type="number" min="0" step="any" value={energy} onChange={(event) => setEnergy(event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-protein">Protein (g / 100 g)</Label>
                <Input id="food-protein" type="number" min="0" step="any" value={protein} onChange={(event) => setProtein(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-carbs">Carbohydrates (g / 100 g)</Label>
                <Input id="food-carbs" type="number" min="0" step="any" value={carbs} onChange={(event) => setCarbs(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-fat">Fat (g / 100 g)</Label>
                <Input id="food-fat" type="number" min="0" step="any" value={fat} onChange={(event) => setFat(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-fibre">Fibre (g / 100 g)</Label>
                <Input id="food-fibre" type="number" min="0" step="any" value={fibre} onChange={(event) => setFibre(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Nutrition source</Label>
                <Select value={sourceType} onValueChange={setSourceType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Entered manually</SelectItem>
                    <SelectItem value="label">Packaging label</SelectItem>
                    <SelectItem value="database">Food database</SelectItem>
                    <SelectItem value="ai_estimate">AI estimate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="food-source">Source name (optional)</Label>
                <Input id="food-source" value={sourceName} onChange={(event) => setSourceName(event.target.value)} placeholder="e.g. product label" />
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={createFood.isPending || !name.trim() || energy === ""}>
                  <Plus className="mr-1 size-4" /> Save ingredient
                </Button>
              </div>
            </form>
          </SectionCard>

          <SectionCard title={`Your ingredients · ${foods.data?.count ?? 0}`} description="Saved ingredients remain available for any recipe you create.">
            {foods.isLoading ? <Loading rows={3} /> : null}
            {foods.error ? <ErrorState message={errorMessage(foods.error)} /> : null}
            {foods.data?.data.length === 0 ? (
              <EmptyState title="Your food library is empty" description="Add your first ingredient above. You can build up the catalogue over time." />
            ) : (
              <div className="divide-y">
                {foods.data?.data.map((food) => (
                  <div key={food.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2.5 sm:gap-3 sm:py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{food.name}{food.brand ? <span className="text-muted-foreground font-normal"> · {food.brand}</span> : null}</p>
                      <p className="text-muted-foreground text-xs">{food.category} · {food.source_type.replace("_", " ")}{food.source_name ? ` · ${food.source_name}` : ""}</p>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <p className="font-medium">{Math.round(food.energy_kj_per_100g)} kJ <span className="text-muted-foreground font-normal">/ 100 g</span></p>
                      <p className="text-muted-foreground text-xs">P {food.protein_g_per_100g} g · C {food.carbs_g_per_100g} g · F {food.fat_g_per_100g} g</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      ) : (
        <>
          <SectionCard title="Create a recipe" description="Choose ingredients from your library. Nutrition is calculated automatically from the quantities entered.">
            {foods.isLoading ? <Loading rows={2} /> : null}
            {foods.error ? <ErrorState message={errorMessage(foods.error)} /> : null}
            <form onSubmit={submitRecipe} className="space-y-4">
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="recipe-title">Recipe name</Label>
                  <Input id="recipe-title" value={recipeTitle} onChange={(event) => setRecipeTitle(event.target.value)} placeholder="Egg and tomato breakfast" required />
                </div>
                <div className="space-y-1.5">
                  <Label>Meal type</Label>
                  <Select value={recipeCategory} onValueChange={setRecipeCategory}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{MEAL_CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recipe-servings">Number of servings</Label>
                  <Input id="recipe-servings" type="number" min="0.1" step="any" value={servings} onChange={(event) => setServings(event.target.value)} required />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="recipe-description">Description (optional)</Label>
                  <Input id="recipe-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A quick, filling breakfast" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Ingredients and quantities</Label>
                  <span className="text-muted-foreground text-xs">{selectedCount} selected</span>
                </div>
                {foods.data?.data.length ? (
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border p-3">
                    {foods.data.data.map((food) => (
                      <div key={food.id} className="grid grid-cols-[minmax(0,1fr)_88px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_110px] sm:gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{food.name}</p>
                          <p className="text-muted-foreground text-xs">{Math.round(food.energy_kj_per_100g)} kJ / 100 g</p>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs" htmlFor={`quantity-${food.id}`}>Grams</Label>
                          <Input id={`quantity-${food.id}`} type="number" min="0" step="any" value={quantities[food.id] ?? ""} onChange={(event) => setQuantities((current) => ({ ...current, [food.id]: event.target.value }))} placeholder="0" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground rounded-lg border p-4 text-sm">Add ingredients in the Ingredients tab first.</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recipe-instructions">Preparation notes (optional)</Label>
                <Textarea id="recipe-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} rows={3} placeholder="How do you prepare it?" />
              </div>
              <Button type="submit" disabled={createRecipe.isPending || !recipeTitle.trim() || selectedCount === 0}>
                <Plus className="mr-1 size-4" /> Save recipe
              </Button>
            </form>
          </SectionCard>

          <SectionCard title={`Your recipes · ${recipes.data?.count ?? 0}`} description="Meal types are labels, not limits. Add as many options as you want.">
            {recipes.isLoading ? <Loading rows={3} /> : null}
            {recipes.error ? <ErrorState message={errorMessage(recipes.error)} /> : null}
            {recipes.data?.data.length === 0 ? (
              <EmptyState title="No recipes saved yet" description="Create a recipe using ingredients from your library." />
            ) : (
              <div className="space-y-3">
                {recipes.data?.data.map((recipe) => (
                  <div key={recipe.id} className="min-w-0 rounded-lg border p-3 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><p className="font-medium">{recipe.title}</p><p className="text-muted-foreground text-xs capitalize">{recipe.category} · {recipe.servings} serving(s) · {recipe.ingredients.length} ingredients</p></div>
                      <div className="text-right"><p className="font-semibold tabular-nums">{Math.round(recipe.nutrition_per_serving.energy_kj)} kJ</p><p className="text-muted-foreground text-xs">{Math.round(recipe.nutrition_per_serving.energy_kcal)} kcal per serving</p></div>
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs">Protein {recipe.nutrition_per_serving.protein_g} g · Carbs {recipe.nutrition_per_serving.carbs_g} g · Fat {recipe.nutrition_per_serving.fat_g} g · Fibre {recipe.nutrition_per_serving.fibre_g} g</p>
                    <p className="mt-2 text-sm">{recipe.ingredients.map((item) => `${item.food_name} ${item.quantity_g} g`).join(" · ")}</p>
                    {recipe.instructions ? <p className="text-muted-foreground mt-2 text-sm">{recipe.instructions}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      )}
    </>
  )
}
