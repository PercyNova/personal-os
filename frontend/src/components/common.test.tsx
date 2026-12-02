import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { EmptyState, StatCard, StatusBadge } from "@/components/common"

describe("StatusBadge", () => {
  it("renders a readable label for machine states", () => {
    render(<StatusBadge status="in_progress" />)
    expect(screen.getByText("in progress")).toBeInTheDocument()
  })
})

describe("StatCard", () => {
  it("shows the label, value and hint", () => {
    render(
      <StatCard label="Consistency" value="67%" hint="Last 7 days" progress={67} />,
    )
    expect(screen.getByText("Consistency")).toBeInTheDocument()
    expect(screen.getByText("67%")).toBeInTheDocument()
    expect(screen.getByText("Last 7 days")).toBeInTheDocument()
  })
})

describe("EmptyState", () => {
  it("explains what is missing", () => {
    render(
      <EmptyState
        title="No habits yet"
        description="Create one habit you can keep."
      />,
    )
    expect(screen.getByText("No habits yet")).toBeInTheDocument()
    expect(screen.getByText("Create one habit you can keep.")).toBeInTheDocument()
  })
})
