import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { Progress } from "@/components/ui/progress"

describe("Progress", () => {
  it("exposes the value to assistive technology", () => {
    render(<Progress value={42} />)
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "42")
  })

  it("clamps values outside 0-100", () => {
    render(<Progress value={180} />)
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100")
  })
})
