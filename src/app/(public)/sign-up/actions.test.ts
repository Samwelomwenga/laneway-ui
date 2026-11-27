import type { SignUpState } from "@/app/(public)/sign-up/sign-up-state"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { signUp } from "@/app/(public)/sign-up/actions"

vi.hoisted(() => {
  vi.stubEnv("LANEWAY_API_URL", "http://api.test:8080")
})

const incoming = new Headers({ "cf-connecting-ip": "203.0.113.9", "accept-language": "fr-KE,fr;q=0.9,en;q=0.8" })

vi.mock("next/headers", () => ({
  headers: async () => incoming,
}))

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`)
  },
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

const entered = {
  firstName: "Sam",
  lastName: "Otieno",
  username: "sam-o",
  email: "sam@laneway.test",
}

const fromTheBrowser = {
  ...entered,
  password: "correct horse battery",
  language: "sw-KE",
  timeZone: "Africa/Nairobi",
  navigation: "client",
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
    await expect(sentBody()).resolves.toEqual({
      firstName: "Sam",
      lastName: "Otieno",
      username: "sam-o",
      email: "sam@laneway.test",
      password: "correct horse battery",
      language: "sw-KE",
      timeZone: "Africa/Nairobi",
    })
  })

  it("returns the email on a 202 when the page navigates on the client", async () => {
    fetchMock.mockResolvedValue(apiReply(202))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({ status: "sent", email: "sam@laneway.test" })
  })

  it("redirects to check your email on a 202 when the form posted without JavaScript", async () => {
    fetchMock.mockResolvedValue(apiReply(202))
    const { language: _, timeZone: __, navigation: ___, ...nativeFields } = fromTheBrowser

    await expect(signUp(idle, form(nativeFields))).rejects.toThrow("redirect /check-your-email")
    await expect(sentBody()).resolves.toEqual(expect.objectContaining({ language: "fr-KE", timeZone: "UTC" }))
  })

  it("keeps what the user typed, except the password, and marks a taken username on a 409", async () => {
    fetchMock.mockResolvedValue(apiReply(409, [
      { field: "username", code: "duplicate" },
    ]))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({
        status: "rejected",
        attempt: 1,
        values: entered,
        errors: [
          { field: "username", code: "duplicate" },
        ],
      })
  })

  it("passes the password policy codes on a 400", async () => {
    fetchMock.mockResolvedValue(apiReply(400, [
      { field: "password", code: "containsContextWord" },
    ]))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual(expect.objectContaining({
        status: "rejected",
        errors: [
          { field: "password", code: "containsContextWord" },
        ],
      }))
  })

  it("passes Retry-After on a 429", async () => {
    fetchMock.mockResolvedValue(apiReply(429, [], {
      headers: { "retry-after": "300" },
    }))

    await expect(signUp({
      status: "tooManyRequests",
      attempt: 2,
      values: entered,
      retryAfterSeconds: 60,
    }, form(fromTheBrowser)))
      .resolves
      .toEqual({
        status: "tooManyRequests",
        attempt: 3,
        values: entered,
        retryAfterSeconds: 300,
      })
  })

  it("falls back to a generic failure on anything else", async () => {
    fetchMock.mockResolvedValue(apiReply(500))

    await expect(signUp(idle, form(fromTheBrowser)))
      .resolves
      .toEqual({ status: "failed", attempt: 1, values: entered })
  })
})
