import { describe, expect, it } from "vitest"
import { applyPalette, getPalette } from "./palette"

describe("palette", () => {
  it("persists the selection", () => {
    applyPalette("moss")
    expect(getPalette()).toBe("moss")
    expect(document.documentElement.dataset.palette).toBe("moss")
  })
  it("falls back on unknown values", () => {
    localStorage.setItem("personal-os-palette", "neon")
    expect(getPalette()).toBe("linen")
  })
})
