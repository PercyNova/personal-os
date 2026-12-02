import { describe, expect, it } from "vitest"

import { validateCredentials } from "@/features/auth/credentials"

describe("validateCredentials", () => {
  it("accepts a complete credential pair", () => {
    expect(validateCredentials("owner@example.org", "a-long-password")).toEqual({})
  })

  it("rejects a missing email", () => {
    expect(validateCredentials("  ", "a-long-password").email).toBeDefined()
  })

  it("rejects a malformed email", () => {
    expect(validateCredentials("owner@", "a-long-password").email).toBeDefined()
  })

  it("rejects a short password", () => {
    expect(validateCredentials("owner@example.org", "short").password).toBeDefined()
  })

  it("rejects a missing password", () => {
    expect(validateCredentials("owner@example.org", "").password).toBeDefined()
  })
})
