import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { changeEmail, changePassword } from "@/app/(protected)/settings/actions"

vi.hoisted(() => {
  vi.stubEnv("LANEWAY_API_URL", "http://api.test:8080")
})

const incoming = new Headers({ cookie: "__Host-Http-lnw_access=access; __Host-Http-lnw_refresh=refresh" })

vi.mock("next/headers", () => ({
  headers: async () => incoming,
}))

const refresh = vi.hoisted(() => vi.fn())

vi.mock("next/cache", () => ({ refresh }))

const PROFILE = Response.json({
  success: true,
  message: "",
  data: {
    id: "u1",
    username: "sam",
    email: "sam@laneway.test",
    pendingEmail: null,
  },
  statusCode: 200,
  errors: [],
})

function apiReply(status: number, errors: { field: string | null, code: string }[] = [], init: ResponseInit = {}) {
  return Response.json({
    success: status < 400,
    message: "",
    data: null,
    statusCode: status,
    errors: errors.map(error => ({ ...error, message: "" })),
  }, { status, ...init })
}

const fetchMock = vi.fn<typeof fetch>()

function answerWith(reply: Response) {
  fetchMock.mockImplementation(async (input) => {
    const url = new Request(input).url
    return url.endsWith("/api/v1/profile")
      ? PROFILE.clone()
      : reply
  })
}

function lastWrite(): Request {
  const [input, init] = fetchMock.mock.lastCall!
  return new Request(input, init)
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  refresh.mockReset()
})

describe("changeEmail", () => {
  const change = { password: "correct horse", newEmail: "new@laneway.test" }

  it("sends the password and new address, then refreshes the pane", async () => {
    answerWith(apiReply(202))

    await expect(changeEmail(change, "/settings/email")).resolves.toEqual({ ok: true })

    const sent = lastWrite()
    expect(sent.url).toBe("http://api.test:8080/api/v1/auth/change-email")
    expect(sent.method).toBe("POST")
    await expect(sent.json()).resolves.toEqual(change)
    expect(refresh).toHaveBeenCalled()
  })

  it("names an incorrect password on the password field", async () => {
    answerWith(apiReply(400, [
      { field: "password", code: "wrongPassword" },
    ]))

    await expect(changeEmail(change, "/settings/email")).resolves.toEqual({
      ok: false,
      reason: "invalid",
      errors: { password: "Incorrect password." },
    })
    expect(refresh).not.toHaveBeenCalled()
  })

  it("reports a sign-in block with the API's Retry-After", async () => {
    answerWith(apiReply(429, [
      { field: null, code: "tooManyRequests" },
    ], {
      headers: { "retry-after": "297" },
    }))

    await expect(changeEmail(change, "/settings/email")).resolves.toEqual({
      ok: false,
      reason: "blocked",
      retryAfterSeconds: 297,
    })
  })

  it("returns the typed 401 without sending the change when the session is gone", async () => {
    fetchMock.mockResolvedValue(apiReply(401))

    await expect(changeEmail(change, "/settings/email")).resolves.toEqual({
      ok: false,
      reason: "notAuthenticated",
      returnTo: "/settings/email",
    })
    expect(fetchMock.mock.calls.map(([input]) => new Request(input).url)).not.toContain(
      "http://api.test:8080/api/v1/auth/change-email",
    )
  })

  it("fails when the API errors", async () => {
    answerWith(new Response(null, { status: 503 }))

    await expect(changeEmail(change, "/settings/email")).resolves.toEqual({ ok: false, reason: "failed" })
  })

  it("fails when the API can't be reached", async () => {
    fetchMock.mockImplementation(async (input) => {
      if (new Request(input).url.endsWith("/api/v1/profile")) {
        return PROFILE.clone()
      }
      throw new TypeError("fetch failed")
    })

    await expect(changeEmail(change, "/settings/email")).resolves.toEqual({ ok: false, reason: "failed" })
  })
})

describe("changePassword", () => {
  const change = { currentPassword: "correct horse", newPassword: "battery staple paper" }

  it("sends both passwords and succeeds on the API's 204", async () => {
    answerWith(new Response(null, { status: 204 }))

    await expect(changePassword(change, "/settings/password")).resolves.toEqual({ ok: true })

    const sent = lastWrite()
    expect(sent.url).toBe("http://api.test:8080/api/v1/auth/change-password")
    await expect(sent.json()).resolves.toEqual(change)
  })

  it("names an incorrect current password on its own field", async () => {
    answerWith(apiReply(400, [
      { field: "currentPassword", code: "wrongPassword" },
    ]))

    await expect(changePassword(change, "/settings/password")).resolves.toEqual({
      ok: false,
      reason: "invalid",
      errors: { currentPassword: "Incorrect password." },
    })
  })
})
