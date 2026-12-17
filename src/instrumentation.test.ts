import { afterEach, describe, expect, it, vi } from "vitest"
import { register } from "@/instrumentation"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

function stubExit() {
  vi.spyOn(console, "error").mockImplementation(() => {})
  return vi.spyOn(process, "exit").mockImplementation(() => undefined as never)
}

describe("register", () => {
  it("stops a Node.js server that has no LANEWAY_STORAGE_ORIGIN", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", undefined)
    const exit = stubExit()

    await register()

    expect(exit).toHaveBeenCalledWith(1)
    expect(String(vi.mocked(console.error).mock.calls[0]?.[0])).toContain("LANEWAY_STORAGE_ORIGIN")
  })

  it("starts a Node.js server that has LANEWAY_STORAGE_ORIGIN", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", "https://storage.laneway.test")
    const exit = stubExit()

    await register()

    expect(exit).not.toHaveBeenCalled()
  })

  it("skips the check on the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", undefined)
    const exit = stubExit()

    await register()

    expect(exit).not.toHaveBeenCalled()
  })
})
