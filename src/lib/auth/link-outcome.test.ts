import { describe, expect, it } from "vitest"
import { linkOutcome } from "@/lib/auth/link-outcome"

describe("linkOutcome", () => {
  it("is done when the API accepts the link", () => {
    expect(linkOutcome({ status: 204, errors: [] })).toEqual({ phase: "done" })
  })

  it("is dead when the API answers invalidToken, whether the link expired, was used, or never existed", () => {
    expect(linkOutcome({
      status: 400,
      errors: [
        { field: "token", code: "invalidToken", message: "This link is invalid or has expired." },
      ],
    })).toEqual({ phase: "dead" })
  })

  it("is taken when someone else verified the address first", () => {
    expect(linkOutcome({
      status: 409,
      errors: [
        { field: null, code: "duplicate", message: "A user with this email already exists." },
      ],
    })).toEqual({ phase: "taken" })
  })

  it("puts a refused new password back on the form with the rule it broke", () => {
    expect(linkOutcome({
      status: 400,
      errors: [
        { field: "newPassword", code: "breachedPassword", message: "'newPassword' appears in a breach." },
      ],
    })).toEqual({
      phase: "ready",
      errors: { newPassword: "Use a stronger password. That one appears in data leaks from other sites, so attackers try it first." },
    })
  })

  it("says an incorrect recent password is incorrect", () => {
    expect(linkOutcome({
      status: 400,
      errors: [
        { field: "recentPassword", code: "wrongPassword", message: "'recentPassword' is wrong." },
      ],
    })).toEqual({
      phase: "ready",
      errors: { recentPassword: "Incorrect password." },
    })
  })

  it("keeps the form and says something went wrong when the API fails", () => {
    expect(linkOutcome({ status: 500, errors: [] })).toEqual({
      phase: "ready",
      errors: {},
      formError: "Something went wrong. Try again.",
    })
  })

  it("says something went wrong when a refusal names no password field", () => {
    expect(linkOutcome({
      status: 400,
      errors: [
        { field: "token", code: "required", message: "'token' is required." },
      ],
    })).toEqual({
      phase: "ready",
      errors: {},
      formError: "Something went wrong. Try again.",
    })
  })
})
