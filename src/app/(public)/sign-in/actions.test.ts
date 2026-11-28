import type { SignInState } from "@/app/(public)/sign-in/actions"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { signIn } from "@/app/(public)/sign-in/actions"

vi.hoisted(() => {
  vi.stubEnv("LANEWAY_API_URL", "http://api.test:8080")
})

const incoming = new Headers({ "cf-connecting-ip": "203.0.113.9", "user-agent": "Firefox" })

const cookieJar = {
  set: vi.fn(),
  delete: vi.fn(),
}

vi.mock("next/headers", () => ({
  headers: async () => incoming,
  cookies: async () => cookieJar,
}))

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`)
  },
}))

const ACCESS_SET_COOKIE = "__Host-Http-lnw_access=new-access; Max-Age=840; Path=/; Secure; HttpOnly; SameSite=Lax"

function apiReply(status: number, errors: { field: string | null, code: string }[] = [], init: ResponseInit = {}) {
  return Response.json({
    success: status < 400,
    message: "",
    data: null,
    statusCode: status,
    errors: errors.map(error => ({ ...error, message: "" })),
  }, { status, ...init })
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value)
  }
  return data
}

const idle: SignInState = { status: "idle", email: "", attempt: 0 }

const credentials = { email: "sam@laneway.test", password: "correct horse", returnTo: "/settings/email?tab=1" }

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  cookieJar.set.mockReset()
  cookieJar.delete.mockReset()
})

describe("signIn", () => {
  it("relays the cookies and redirects to returnTo when the form posted without JavaScript", async () => {
    fetchMock.mockResolvedValue(apiReply(200, [], {
      headers: { "set-cookie": ACCESS_SET_COOKIE },
    }))

    await expect(signIn(idle, form(credentials))).rejects.toThrow("redirect /settings/email?tab=1")

    const [input, init] = fetchMock.mock.lastCall!
    const sent = new Request(input, init)
    expect(sent.url).toBe("http://api.test:8080/api/v1/auth/sign-in")
    expect(sent.method).toBe("POST")
    await expect(sent.json()).resolves.toEqual({ email: "sam@laneway.test", password: "correct horse" })
    expect(cookieJar.set).toHaveBeenCalledWith(expect.objectContaining({ name: "__Host-Http-lnw_access", value: "new-access" }))
  })

  it("returns the signed-in state instead of redirecting when the page navigates on the client", async () => {
    fetchMock.mockResolvedValue(apiReply(200, [], {
      headers: { "set-cookie": ACCESS_SET_COOKIE },
    }))

    await expect(signIn(idle, form({ ...credentials, navigation: "client" })))
      .resolves
      .toEqual({ status: "signedIn", returnTo: "/settings/email?tab=1" })
    expect(cookieJar.set).toHaveBeenCalledOnce()
  })

  it("never returns to a public page or another origin", async () => {
    fetchMock.mockResolvedValue(apiReply(200))

    await expect(signIn(idle, form({ ...credentials, returnTo: "//evil.test" }))).rejects.toThrow("redirect /")
  })

  it("keeps the email and counts the attempt on a 401", async () => {
    fetchMock.mockResolvedValue(apiReply(401, [
      { field: null, code: "invalidCredentials" },
    ]))

    await expect(signIn({ status: "incorrect", email: "old@laneway.test", attempt: 2 }, form(credentials)))
      .resolves
      .toEqual({ status: "incorrect", email: "sam@laneway.test", attempt: 3 })
    expect(cookieJar.set).not.toHaveBeenCalled()
  })

  it("asks for a verified email on a 403 emailNotVerified", async () => {
    fetchMock.mockResolvedValue(apiReply(403, [
      { field: null, code: "emailNotVerified" },
    ]))

    await expect(signIn(idle, form(credentials)))
      .resolves
      .toEqual({ status: "unverified", email: "sam@laneway.test", attempt: 1 })
  })

  it("treats a 403 without emailNotVerified as a generic failure", async () => {
    fetchMock.mockResolvedValue(apiReply(403, [
      { field: null, code: "forbidden" },
    ]))

    await expect(signIn(idle, form(credentials)))
      .resolves
      .toEqual({ status: "failed", email: "sam@laneway.test", attempt: 1 })
  })

  it("passes Retry-After on a 429", async () => {
    fetchMock.mockResolvedValue(apiReply(429, [], {
      headers: { "retry-after": "540" },
    }))

    await expect(signIn(idle, form(credentials)))
      .resolves
      .toEqual({
        status: "tooManyRequests",
        email: "sam@laneway.test",
        attempt: 1,
        retryAfterSeconds: 540,
      })
  })

  it("falls back to a generic failure on anything else", async () => {
    fetchMock.mockResolvedValue(apiReply(500))

    await expect(signIn(idle, form(credentials)))
      .resolves
      .toEqual({ status: "failed", email: "sam@laneway.test", attempt: 1 })
  })
})
