import { describe, expect, it } from "vitest"
import { signInFailure } from "@/app/(public)/sign-in/sign-in-failure"
import { NetworkError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"

describe("signInFailure", () => {
  it("says the credentials are incorrect on a 401", () => {
    expect(signInFailure(apiError(401, [
      { field: null, code: "invalidCredentials" },
    ]))).toEqual({ status: "incorrect" })
  })

  it("asks for a verified email on a 403 emailNotVerified", () => {
    expect(signInFailure(apiError(403, [
      { field: null, code: "emailNotVerified" },
    ]))).toEqual({ status: "unverified" })
  })

  it("treats a 403 without emailNotVerified as a generic failure", () => {
    expect(signInFailure(apiError(403, [
      { field: null, code: "forbidden" },
    ]))).toEqual({ status: "failed" })
  })

  it("passes Retry-After on a 429", () => {
    expect(signInFailure(apiError(429, [], 540))).toEqual({ status: "tooManyRequests", retryAfterSeconds: 540 })
  })

  it("waits 60 seconds on a 429 with no Retry-After", () => {
    expect(signInFailure(apiError(429))).toEqual({ status: "tooManyRequests", retryAfterSeconds: 60 })
  })

  it("falls back to a generic failure on a 500 or a network error", () => {
    expect(signInFailure(apiError(500))).toEqual({ status: "failed" })
    expect(signInFailure(new NetworkError(new TypeError("offline")))).toEqual({ status: "failed" })
  })
})
