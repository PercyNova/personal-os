import { describe, expect, it } from "vitest"
import { mixByDimension, monthRange, shiftMonth } from "./check-ins"

describe("check-ins dates and mixing", () => {
  it("handles year boundaries and leap years", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12")
    expect(monthRange("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" })
  })
  it("alternates dimensions without losing entries", () => {
    const items = ["a", "a", "b", "b"].map((d) => ({ dimension_ids: [d] }))
    const mixed = mixByDimension(items, () => 0.5)
    expect(mixed).toHaveLength(4)
    expect(mixed[0].dimension_ids[0]).not.toBe(mixed[1].dimension_ids[0])
  })
})
