import { expect, it } from "vitest"
import { monthsToTarget } from "./savings"

it("counts skipped months and recorded months correctly", () => {
  const now = new Date("2027-01-15T00:00:00Z")
  expect(monthsToTarget(0, 300, 100, {}, [], now)).toBe(3)
  expect(monthsToTarget(0, 300, 100, { "2027-02": "0" }, [], now)).toBe(4)
  expect(monthsToTarget(100, 300, 100, {}, ["2027-01"], now)).toBe(2)
  expect(monthsToTarget(0, 300, 0, {}, [], now)).toBeNull()
})
