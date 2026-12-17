import { afterEach, describe, expect, it, vi } from "vitest"
import { register } from "@/instrumentation"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("register", () => {
  it("stops a Node.js server that has no LANEWAY_STORAGE_ORIGIN", () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", undefined)

    expect(register).toThrow("LANEWAY_STORAGE_ORIGIN")
  })

  it("starts a Node.js server that has LANEWAY_STORAGE_ORIGIN", () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", "https://storage.laneway.test")

    expect(register).not.toThrow()
  })

  it("skips the check on the edge runtime", () => {
    vi.stubEnv("NEXT_RUNTIME", "edge")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", undefined)

    expect(register).not.toThrow()
  })
})
