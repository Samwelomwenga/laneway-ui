import { describe, expect, it } from "vitest"
import { passwordCheckedFailure } from "@/app/(protected)/settings/password-checked-failure"
import { NetworkError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"

describe("passwordCheckedFailure", () => {
  it("names an incorrect password on the password field", () => {
    expect(passwordCheckedFailure(apiError(400, [
      { field: "password", code: "wrongPassword" },
    ]))).toEqual({
      reason: "invalid",
      errors: { password: "Incorrect password." },
    })
  })

  it("names an incorrect current password on its own field", () => {
    expect(passwordCheckedFailure(apiError(400, [
      { field: "currentPassword", code: "wrongPassword" },
    ]))).toEqual({
      reason: "invalid",
      errors: { currentPassword: "Incorrect password." },
    })
  })

  it("names every place that needs another admin first", () => {
    expect(passwordCheckedFailure(apiError(409, [
      { field: "workspaces", code: "lastAdmin", message: "Make another member of the workspace 'Design' an admin first." },
      { field: "boards", code: "lastAdmin", message: "Make another member of the board 'Sam's roadmap' an admin first." },
    ]))).toEqual({
      reason: "refused",
      message: "You're the only admin of Design and Sam's roadmap. Make someone else an admin there first.",
    })
  })

  it("reports a sign-in block with the API's Retry-After", () => {
    expect(passwordCheckedFailure(apiError(429, [], 120))).toEqual({ reason: "blocked", retryAfterSeconds: 120 })
  })

  it("blocks for 60 seconds on a 429 with no Retry-After", () => {
    expect(passwordCheckedFailure(apiError(429))).toEqual({ reason: "blocked", retryAfterSeconds: 60 })
  })

  it("fails when the API errors without naming a field", () => {
    expect(passwordCheckedFailure(apiError(500))).toEqual({ reason: "failed" })
  })

  it("fails when the API can't be reached", () => {
    expect(passwordCheckedFailure(new NetworkError(new TypeError("offline")))).toEqual({ reason: "failed" })
  })
})
