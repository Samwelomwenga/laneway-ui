import type { NextResponse } from "next/server"
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { config, proxy } from "@/proxy"

const REFRESH = "__Host-Http-lnw_refresh"

const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://lh3.googleusercontent.com https://storage.laneway.test; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"
const devCsp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://lh3.googleusercontent.com https://storage.laneway.test; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"

const fetchMock = vi.fn<typeof fetch>()

function expectUntouched(response: NextResponse) {
  expect(response.headers.getSetCookie()).toEqual([])
  expect(getRedirectUrl(response)).toBeNull()
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
  vi.stubEnv("LANEWAY_STORAGE_ORIGIN", "https://storage.laneway.test")
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  fetchMock.mockReset()
})

function cspFor(path: string, cookies: Record<string, string> = {}) {
  return proxy(request(path, cookies)).headers.get("content-security-policy")
}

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

  it.each(["/sign-up", "/sign-up/google"])("never redirects away from the public path %s", (path) => {
    const response = proxy(request(path))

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

  it("takes a Google error along to /, the page that shows it to a signed-in user", () => {
    const response = proxy(request("/sign-in?googleError=failed", signedIn))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/?googleError=failed")
  })

  it("sends sign-up with a refresh cookie to its returnTo", () => {
    const response = proxy(request("/sign-up?returnTo=%2Fsettings", signedIn))

    expect(getRedirectUrl(response)).toBe("https://laneway.test/settings")
  })

  it.each(["/forgot-password", "/sign-up/google"])("leaves %s alone", (path) => {
    const response = proxy(request(path, signedIn))

    expect(getRedirectUrl(response)).toBeNull()
  })
})

describe("proxy content security policy", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production")
  })

  it("sends the CSP on a pass-through response", () => {
    expect(cspFor("/sign-up")).toBe(csp)
  })

  it("sends the CSP on the redirect to sign-in", () => {
    expect(cspFor("/settings")).toBe(csp)
  })

  it("sends the CSP on the signed-in redirect away from sign-in", () => {
    expect(cspFor("/sign-in", { [REFRESH]: "rt-live" })).toBe(csp)
  })

  it("names whatever storage origin the server started with", () => {
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", "https://storage.other.test")

    expect(cspFor("/sign-up")).toContain("img-src 'self' data: blob: https://lh3.googleusercontent.com https://storage.other.test;")
  })

  it("keeps upgrade-insecure-requests off when storage answers on plain http", () => {
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", "http://127.0.0.1:54421")

    const policy = cspFor("/sign-up")

    expect(policy).toContain("img-src 'self' data: blob: https://lh3.googleusercontent.com http://127.0.0.1:54421;")
    expect(policy).not.toContain("upgrade-insecure-requests")
  })

  it("allows unsafe-eval in development for React's dev tooling", () => {
    vi.stubEnv("NODE_ENV", "development")

    expect(cspFor("/sign-up")).toBe(devCsp)
  })

  it("throws without LANEWAY_STORAGE_ORIGIN", () => {
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", undefined)

    expect(() => cspFor("/sign-up")).toThrow("LANEWAY_STORAGE_ORIGIN")
  })
})
