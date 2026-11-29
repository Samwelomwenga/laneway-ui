import type { SignUpState } from "@/app/(public)/sign-up/actions"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { signUp } from "@/app/(public)/sign-up/actions"

vi.hoisted(() => {
  vi.stubEnv("LANEWAY_API_URL", "http://api.test:8080")
})

const incoming = new Headers({ "cf-connecting-ip": "203.0.113.9" })

vi.mock("next/headers", () => ({
  headers: async () => incoming,
}))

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

const idle: SignUpState = { status: "idle", attempt: 0 }

const fromTheBrowser = {
  firstName: "Sam",
  lastName: "Otieno",
  username: "sam-o",
  email: "sam@laneway.test",
  password: "correct horse battery",
  language: "sw-KE",
  timeZone: "Africa/Nairobi",
}

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

async function sentBody(): Promise<unknown> {
  const [input, init] = fetchMock.mock.lastCall!
  return new Request(input, init).json()
}

describe("signUp", () => {
  it("sends the five fields with the browser's language and time zone, and no location", async () => {
    fetchMock.mockResolvedValue(apiReply(202))

    await signUp(idle, form(fromTheBrowser))

    const [input, init] = fetchMock.mock.lastCall!
    const sent = new Request(input, init)
    expect(sent.url).toBe("http://api.test:8080/api/v1/auth/sign-up")
    expect(sent.method).toBe("POST")
    await expect(sentBody()).resolves.toEqual(fromTheBrowser)
  })

  it("returns the email on a 202", async () => {
    fetchMock.mockResolvedValue(apiReply(202))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({ status: "sent", email: "sam@laneway.test" })
  })

  it("puts the taken copy on the username on a 409", async () => {
    fetchMock.mockResolvedValue(apiReply(409, [
      { field: "username", code: "duplicate" },
    ]))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({
        status: "rejected",
        attempt: 1,
        errors: { username: "Someone already has that username. Try another." },
      })
  })

  it("puts the format copy on the username for any other username code", async () => {
    fetchMock.mockResolvedValue(apiReply(400, [
      { field: "username", code: "invalidFormat" },
    ]))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual(expect.objectContaining({
        errors: { username: "Use 3 to 50 of a-z, 0-9, _ and -, starting with a letter or digit." },
      }))
  })

  it("puts the password policy copy on the password on a 400", async () => {
    fetchMock.mockResolvedValue(apiReply(400, [
      { field: "password", code: "containsContextWord" },
    ]))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({
        status: "rejected",
        attempt: 1,
        errors: { password: "Use a stronger password. Leave out your username, the part of your email before the @, and the word laneway." },
      })
  })

  it("adds a form error for a code on a field the form can't place", async () => {
    fetchMock.mockResolvedValue(apiReply(400, [
      { field: "timeZone", code: "invalid" },
    ]))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({
        status: "rejected",
        attempt: 1,
        errors: {},
        formError: "Something went wrong. Try again.",
      })
  })

  it("passes Retry-After on a 429", async () => {
    fetchMock.mockResolvedValue(apiReply(429, [], {
      headers: { "retry-after": "300" },
    }))

    await expect(signUp({
      status: "tooManyRequests",
      attempt: 2,
      retryAfterSeconds: 60,
    }, form(fromTheBrowser)))
      .resolves
      .toEqual({
        status: "tooManyRequests",
        attempt: 3,
        retryAfterSeconds: 300,
      })
  })

  it("falls back to a generic failure on anything else", async () => {
    fetchMock.mockResolvedValue(apiReply(500))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({ status: "failed", attempt: 1 })
  })
})
