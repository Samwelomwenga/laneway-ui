import type { NextResponse } from "next/server"
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { config, proxy } from "@/proxy"

const REFRESH = "__Host-Http-lnw_refresh"

const fetchMock = vi.fn<typeof fetch>()

function expectUntouched(response: NextResponse) {
  expect(response.headers.getSetCookie()).toEqual([])
  expect(getRedirectUrl(response)).toBeNull()
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

function request(path: string, cookies: Record<string, string> = {}, headers: Record<string, string> = {}, method = "GET") {
  const cookie = Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join("; ")
  return new NextRequest(`https://laneway.test${path}`, {
    method,
    headers: cookie === ""
      ? headers
      : { ...headers, cookie },
  })
}

describe("proxy matcher", () => {
  it.each([
    "/",
    "/settings/email",
    "/sign-in",
    "/boards/7",
    "/specimen",
    "/api/other",
  ])("runs on %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true)
  })

  it.each([
    "/api/health",
    "/api/browser-errors",
    "/api/v1/auth/username-available",
    "/api/v2/sessions",
    "/_next/static/chunks/main.js",
    "/_next/image",
    "/favicon.ico",
    "/mascot/cobble-welcoming.webm",
    "/specimen/cover.svg",
  ])("skips %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false)
  })
})

describe("proxy redirect", () => {
  it("sends a protected path with no refresh cookie to sign-in with its path and query", () => {
    const response = proxy(request("/settings/email?tab=change"))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/sign-in?returnTo=%2Fsettings%2Femail%3Ftab%3Dchange")
  })

  it("counts an empty refresh cookie as none", () => {
    const response = proxy(request("/", { [REFRESH]: "" }))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/sign-in?returnTo=%2F")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("redirects a POST to a protected path like any other request", () => {
    const response = proxy(request("/settings/email", {}, { "next-action": "7f3a" }, "POST"))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/sign-in?returnTo=%2Fsettings%2Femail")
  })

  it("never redirects away from a public path", () => {
    const response = proxy(request("/sign-up"))

    expect(getRedirectUrl(response)).toBeNull()
  })
})

describe("proxy pass-through", () => {
  it("lets a refresh cookie with no access cookie through without calling the API or setting a cookie", () => {
    const response = proxy(request("/settings", { [REFRESH]: "rt-old" }))

    expect(fetchMock).not.toHaveBeenCalled()
    expectUntouched(response)
  })
})

describe("proxy signed-in redirect", () => {
  const signedIn = { [REFRESH]: "rt-live" }

  it("sends sign-in with a refresh cookie to its returnTo", () => {
    const response = proxy(request("/sign-in?returnTo=%2Fsettings%2Femail%3Ftab%3D1", signedIn))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/settings/email?tab=1")
  })

  it("sends sign-in with no returnTo to /", () => {
    const response = proxy(request("/sign-in", signedIn))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/")
  })

  it.each([
    "//evil.test",
    "https://evil.test/",
    "/sign-up",
  ])("sends sign-in to / for the unsafe returnTo %s", (returnTo) => {
    const response = proxy(request(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`, signedIn))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/")
  })

  it("sends sign-up with a refresh cookie to its returnTo", () => {
    const response = proxy(request("/sign-up?returnTo=%2Fsettings", signedIn))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/settings")
  })

  it("leaves other public pages alone", () => {
    const response = proxy(request("/forgot-password", signedIn))

    expect(getRedirectUrl(response)).toBeNull()
  })
})
