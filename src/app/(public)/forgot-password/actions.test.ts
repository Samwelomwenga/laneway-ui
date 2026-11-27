import type { ForgotPasswordState } from "@/app/(public)/forgot-password/forgot-password-state"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { requestPasswordReset } from "@/app/(public)/forgot-password/actions"

vi.hoisted(() => {
  vi.stubEnv("LANEWAY_API_URL", "http://api.test:8080")
})

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "cf-connecting-ip": "203.0.113.9" }),
}))

function form(email: string): FormData {
  const data = new FormData()
  data.set("email", email)
  return data
}

const idle: ForgotPasswordState = { status: "idle", email: "", attempt: 0 }

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe("requestPasswordReset", () => {
  it("asks laneway-api to send a reset link and answers sent on its 202", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      success: true,
      message: "",
      data: null,
      statusCode: 202,
      errors: [],
    }), {
      status: 202,
      headers: { "content-type": "application/json" },
    }))

    await expect(requestPasswordReset(idle, form("sam@laneway.test")))
      .resolves
      .toEqual({ status: "sent", email: "sam@laneway.test", attempt: 1 })

    const [input, init] = fetchMock.mock.lastCall!
    const sent = new Request(input, init)
    expect(sent.url).toBe("http://api.test:8080/api/v1/auth/forgot-password")
    expect(sent.method).toBe("POST")
    await expect(sent.json()).resolves.toEqual({ email: "sam@laneway.test" })
  })

  it("passes Retry-After on a 429", async () => {
    fetchMock.mockResolvedValue(new Response(null, {
      status: 429,
      headers: { "retry-after": "45" },
    }))

    await expect(requestPasswordReset({
      status: "tooManyRequests",
      email: "sam@laneway.test",
      attempt: 1,
      retryAfterSeconds: 45,
    }, form("sam@laneway.test")))
      .resolves
      .toEqual({
        status: "tooManyRequests",
        email: "sam@laneway.test",
        attempt: 2,
        retryAfterSeconds: 45,
      })
  })

  it("falls back to a generic failure on anything else", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }))

    await expect(requestPasswordReset(idle, form("sam@laneway.test")))
      .resolves
      .toEqual({ status: "failed", email: "sam@laneway.test", attempt: 1 })
  })
})
