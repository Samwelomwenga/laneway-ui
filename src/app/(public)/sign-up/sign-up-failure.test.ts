import { describe, expect, it } from "vitest"
import { signUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { NetworkError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"

describe("signUpFailure", () => {
  it("puts the taken copy on the username on a 409", () => {
    expect(signUpFailure(apiError(409, [
      { field: "username", code: "duplicate" },
    ]))).toEqual({
      status: "rejected",
      errors: { username: "Someone already has that username. Try another." },
    })
  })

  it("puts the format copy on the username for any other username code", () => {
    expect(signUpFailure(apiError(400, [
      { field: "username", code: "invalidFormat" },
    ]))).toEqual({
      status: "rejected",
      errors: { username: "Use 3 to 50 of a-z, 0-9, _ and -, starting with a letter or digit." },
    })
  })

  it("puts the password policy copy on the password on a 400", () => {
    expect(signUpFailure(apiError(400, [
      { field: "password", code: "containsContextWord" },
    ]))).toEqual({
      status: "rejected",
      errors: { password: "Use a stronger password. Leave out your username, the part of your email before the @, and the word laneway." },
    })
  })

  it("adds a form error for a code on a field the form can't place", () => {
    expect(signUpFailure(apiError(400, [
      { field: "timeZone", code: "invalid" },
    ]))).toEqual({
      status: "rejected",
      errors: {},
      formError: "Something went wrong. Try again.",
    })
  })

  it("reports stale terms ahead of any field the API also refused", () => {
    expect(signUpFailure(apiError(400, [
      { field: "username", code: "duplicate" },
      { field: "termsVersion", code: "staleTerms" },
    ]))).toEqual({ status: "staleTerms" })
  })

  it("passes Retry-After on a 429", () => {
    expect(signUpFailure(apiError(429, [], 300))).toEqual({ status: "tooManyRequests", retryAfterSeconds: 300 })
  })

  it("falls back to a generic failure on a 400 with no errors, a 500, or a network error", () => {
    expect(signUpFailure(apiError(400))).toEqual({ status: "failed" })
    expect(signUpFailure(apiError(500))).toEqual({ status: "failed" })
    expect(signUpFailure(new NetworkError(new TypeError("offline")))).toEqual({ status: "failed" })
  })
})
