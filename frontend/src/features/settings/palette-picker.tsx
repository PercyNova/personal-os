import { useState } from "react"
import { applyPalette, getPalette, PALETTES, type Palette } from "@/lib/palette"

const HUES: Record<Palette, [number, number]> = {
  linen: [80, 55],
  forest: [140, 150],
  clay: [55, 40],
  stone: [240, 230],
  hearth: [45, 62],
  moss: [165, 125],
  sakura: [15, 10],
  indigo: [265, 260],
}

export function PalettePicker() {
  const [selected, setSelected] = useState(getPalette)
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Colour theme (saved on this device)</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PALETTES.map(({ id, name }) => {
          const [h, ah] = HUES[id]
          return (
            <label key={id} className="bg-card has-checked:border-primary has-checked:ring-primary has-focus-visible:outline-ring cursor-pointer rounded-lg border p-2 has-checked:ring-1 has-focus-visible:outline-2">
              <input type="radio" name="palette" className="sr-only" checked={selected === id}
                onChange={() => { applyPalette(id); setSelected(id) }} />
              <span aria-hidden className="mb-1.5 flex h-8 overflow-hidden rounded-md border">
                <span className="flex-[3]" style={{ background: `oklch(0.94 0.02 ${h})` }} />
                <span className="flex-1" style={{ background: `oklch(0.55 0.09 ${ah})` }} />
                <span className="flex-1" style={{ background: `oklch(0.27 0.025 ${h})` }} />
              </span>
              <span className="text-sm">{name}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
