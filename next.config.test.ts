import { getRewrittenUrl, isRewrite, unstable_getResponseFromNextConfig } from "next/experimental/testing/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://storage.laneway.test; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"
const devCsp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://storage.laneway.test; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"

const storageOrigin = "https://storage.laneway.test"

const securityHeaders = {
  "content-security-policy": csp,
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "same-origin",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "cross-origin-opener-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
}

const apiPath = "/api/v1/auth/username-available?username=x"
// No port, because unstable_getResponseFromNextConfig rebuilds the destination from its hostname.
const apiUrl = "https://api.laneway.test"

async function responseFor(path: string) {
  const { default: nextConfig } = await import("./next.config")
  return unstable_getResponseFromNextConfig({
    url: `https://laneway.test${path}`,
    nextConfig,
  })
}

async function headersFor(path: string) {
  return Object.fromEntries((await responseFor(path)).headers)
}

beforeEach(() => {
  vi.stubEnv("LANEWAY_STORAGE_ORIGIN", storageOrigin)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("security headers", () => {
  it.each(["/", "/sign-in", "/settings/sessions"])("sends every header on %s", async (path) => {
    vi.stubEnv("NODE_ENV", "production")

    expect(await headersFor(path)).toMatchObject(securityHeaders)
  })

  it.each([apiPath, "/api/v2/sessions"])("skips the security headers on %s", async (path) => {
    vi.stubEnv("NODE_ENV", "production")

    const headers = await headersFor(path)

    for (const name of Object.keys(securityHeaders)) {
      expect(headers).not.toHaveProperty(name)
    }
  })

  it("keeps unsafe-eval out of production", async () => {
    vi.stubEnv("NODE_ENV", "production")

    expect((await headersFor("/"))["content-security-policy"]).not.toContain("'unsafe-eval'")
  })

  it("refuses to build without LANEWAY_STORAGE_ORIGIN", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", undefined)

    await expect(headersFor("/")).rejects.toThrow("LANEWAY_STORAGE_ORIGIN")
  })

  it("keeps upgrade-insecure-requests off when storage answers on plain http", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("LANEWAY_STORAGE_ORIGIN", "http://127.0.0.1:54421")

    const policy = (await headersFor("/"))["content-security-policy"]

    expect(policy).toContain("img-src 'self' data: blob: http://127.0.0.1:54421;")
    expect(policy).not.toContain("upgrade-insecure-requests")
  })

  it("allows unsafe-eval in development for React's dev tooling", async () => {
    vi.stubEnv("NODE_ENV", "development")

    expect((await headersFor("/"))["content-security-policy"]).toBe(devCsp)
  })
})

describe("rewrites", () => {
  it("sends nothing on to laneway-api without LANEWAY_API_URL", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("LANEWAY_API_URL", undefined)

    expect(isRewrite(await responseFor(apiPath))).toBe(false)
  })

  it("sends an API path on to LANEWAY_API_URL with its query", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("LANEWAY_API_URL", apiUrl)

    const response = await responseFor(apiPath)

    expect(getRewrittenUrl(response)).toBe("https://api.laneway.test/api/v1/auth/username-available?username=x")
  })

  it.each(["/", "/api/health", "/api/other"])("leaves %s to Next with LANEWAY_API_URL", async (path) => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("LANEWAY_API_URL", apiUrl)

    expect(isRewrite(await responseFor(path))).toBe(false)
  })
})
