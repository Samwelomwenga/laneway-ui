import { describe, expect, it } from "vitest"
import { NetworkError } from "@/lib/api/errors"
import { linkOutcome } from "@/lib/auth/link-outcome"
import { apiError } from "@/test/api-errors"

const SOMETHING_WENT_WRONG = {
  phase: "ready",
  errors: {},
  formError: "Something went wrong. Try again.",
}

describe("linkOutcome", () => {
  it("is dead when the API answers invalidToken, whether the link expired, was used, or never existed", () => {
    expect(linkOutcome(apiError(400, [
      { field: "token", code: "invalidToken" },
    ]))).toEqual({ phase: "dead" })
  })

  it("is taken when someone else verified the address first", () => {
    expect(linkOutcome(apiError(409, [
      { field: null, code: "duplicate" },
    ]))).toEqual({ phase: "taken" })
  })

  it("puts a refused new password back on the form with the rule it broke", () => {
    expect(linkOutcome(apiError(400, [
      { field: "newPassword", code: "breachedPassword" },
    ]))).toEqual({
      phase: "ready",
      errors: { newPassword: "Use a stronger password. That one appears in data leaks from other sites, so attackers try it first." },
    })
  })

  it("says an incorrect recent password is incorrect", () => {
    expect(linkOutcome(apiError(400, [
      { field: "recentPassword", code: "wrongPassword" },
    ]))).toEqual({
      phase: "ready",
      errors: { recentPassword: "Incorrect password." },
    })
  })

  it("keeps the form and says something went wrong when the API fails", () => {
    expect(linkOutcome(apiError(500))).toEqual(SOMETHING_WENT_WRONG)
  })

  it("keeps the form and says something went wrong when the API can't be reached", () => {
    expect(linkOutcome(new NetworkError(new TypeError("offline")))).toEqual(SOMETHING_WENT_WRONG)
  })

  it("says something went wrong when a refusal names no password field", () => {
    expect(linkOutcome(apiError(400, [
      { field: "token", code: "required" },
    ]))).toEqual(SOMETHING_WENT_WRONG)
  })
})
