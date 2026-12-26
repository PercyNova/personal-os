export const PALETTES = [
  { id: "linen", name: "Warm Linen" },
  { id: "forest", name: "Forest Stillness" },
  { id: "clay", name: "Clay & Terracotta" },
  { id: "stone", name: "Stone & Mist" },
  { id: "hearth", name: "Evening Hearth" },
  { id: "moss", name: "Midnight Moss" },
  { id: "sakura", name: "Sakura Kiln" },
  { id: "indigo", name: "Indigo Dusk" },
] as const

export type Palette = (typeof PALETTES)[number]["id"]

const KEY = "personal-os-palette"

export function getPalette(): Palette {
  const saved = localStorage.getItem(KEY)
  return PALETTES.find((p) => p.id === saved)?.id ?? "linen"
}

export function applyPalette(palette: Palette = getPalette()) {
  document.documentElement.dataset.palette = palette
  localStorage.setItem(KEY, palette)
}
