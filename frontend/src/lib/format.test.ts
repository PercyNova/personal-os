import { describe, expect, it } from "vitest"

import { formatDate, formatPercent, humanise } from "@/lib/format"

describe("formatPercent", () => {
  it("rounds to a whole percentage", () => {
    expect(formatPercent(66.66)).toBe("67%")
    expect(formatPercent(0)).toBe("0%")
  })

  it("returns a dash when there is no value", () => {
    expect(formatPercent(null)).toBe("—")
    expect(formatPercent(undefined)).toBe("—")
  })
})

describe("humanise", () => {
  it("turns snake case identifiers into readable labels", () => {
    expect(humanise("limiting_behaviour")).toBe("Limiting Behaviour")
    expect(humanise("daily_reflection")).toBe("Daily Reflection")
  })
})

describe("formatDate", () => {
  it("formats ISO dates and passes through unparseable values", () => {
    expect(formatDate("2026-03-04")).toContain("2026")
    expect(formatDate("not-a-date")).toBe("not-a-date")
    expect(formatDate(null)).toBe("—")
  })
})
