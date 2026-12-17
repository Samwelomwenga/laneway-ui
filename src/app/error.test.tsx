import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import RouteError from "@/app/error"
import { reportError } from "@/lib/telemetry/browser-report"

vi.mock("@/lib/telemetry/browser-report", () => ({
  reportError: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.mocked(reportError).mockReset()
})

describe("routeError", () => {
  it("reports the error once, with its digest", () => {
    const error = Object.assign(new Error("Server render failed"), { digest: "2048315977" })

    const { rerender } = render(<RouteError error={error} retry={() => {}} />)
    rerender(<RouteError error={error} retry={() => {}} />)

    expect(reportError).toHaveBeenCalledExactlyOnceWith(error, { source: "route-boundary", digest: "2048315977" })
  })

  it("reports a client error with no digest", () => {
    const error = new TypeError("x is undefined")

    render(<RouteError error={error} retry={() => {}} />)

    expect(reportError).toHaveBeenCalledExactlyOnceWith(error, { source: "route-boundary", digest: undefined })
  })
})
