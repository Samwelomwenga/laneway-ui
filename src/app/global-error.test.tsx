import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import GlobalError from "@/app/global-error"
import { reportError } from "@/lib/telemetry/browser-report"

vi.mock("@/lib/telemetry/browser-report", () => ({
  reportError: vi.fn(),
}))
vi.mock("@/app/fonts", () => ({
  instrumentSans: { variable: "font" },
}))

afterEach(() => {
  cleanup()
  vi.mocked(reportError).mockReset()
})

describe("globalError", () => {
  it("reports the error once, with its digest", () => {
    const error = Object.assign(new Error("Root layout failed"), { digest: "991" })

    render(<GlobalError error={error} retry={() => {}} />, { container: document })

    expect(reportError).toHaveBeenCalledExactlyOnceWith(error, { source: "global-boundary", digest: "991" })
  })
})
