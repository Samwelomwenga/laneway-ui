import { describe, expect, it } from "vitest"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { ApiError, NetworkError, SessionEndedError } from "@/lib/api/errors"

function apiError(status: number, errors: ApiError["errors"] = [], retryAfterSeconds: number | null = null) {
  return new ApiError({
    status,
    message: "From the API",
    errors,
    traceId: null,
    retryAfterSeconds,
  })
}

describe("apiErrorCopy", () => {
  it("gives the wait for a 429", () => {
    expect(apiErrorCopy(apiError(429, [], 90))).toBe("Try again in about 2 minutes.")
  })

  it("waits a minute for a 429 with no Retry-After", () => {
    expect(apiErrorCopy(apiError(429))).toBe("Try again in about a minute.")
  })

  it("maps the first error code", () => {
    const errors = [
      { field: "currentPassword", code: "wrongPassword", message: "Wrong" },
      { field: "newPassword", code: "tooShort", message: "Short" },
    ]

    expect(apiErrorCopy(apiError(400, errors))).toBe("Incorrect password.")
  })

  it("falls back for an ApiError with no errors", () => {
    expect(apiErrorCopy(apiError(500))).toBe("Something went wrong. Try again.")
  })

  it("says the network failed for a NetworkError", () => {
    expect(apiErrorCopy(new NetworkError(new TypeError("x")))).toBe("Couldn't reach Laneway. Check your connection and try again.")
  })

  it.each([
    new SessionEndedError(),
    new Error("boom"),
    "a string",
  ])("falls back for %s", (error) => {
    expect(apiErrorCopy(error)).toBe("Something went wrong. Try again.")
  })
})
