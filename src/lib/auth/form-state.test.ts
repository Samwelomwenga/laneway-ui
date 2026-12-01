import { describe, expect, it } from "vitest"
import { NetworkError } from "@/lib/api/errors"
import { emailLinkFailure } from "@/lib/auth/form-state"
import { apiError } from "@/test/api-errors"

describe("emailLinkFailure", () => {
  it("passes Retry-After on a 429", () => {
    expect(emailLinkFailure(apiError(429, [], 45))).toEqual({ status: "tooManyRequests", retryAfterSeconds: 45 })
  })

  it("waits 60 seconds on a 429 with no Retry-After", () => {
    expect(emailLinkFailure(apiError(429))).toEqual({ status: "tooManyRequests", retryAfterSeconds: 60 })
  })

  it("falls back to a generic failure on a 503 or a network error", () => {
    expect(emailLinkFailure(apiError(503))).toEqual({ status: "failed" })
    expect(emailLinkFailure(new NetworkError(new TypeError("offline")))).toEqual({ status: "failed" })
  })
})
