import { describe, expect, it } from "vitest"
import { emailField, newPasswordField } from "@/lib/auth/form-fields"

function firstError(result: { success: boolean, error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message
}

describe("newPasswordField", () => {
  it("asks for a password when the field is empty", () => {
    expect(firstError(newPasswordField.safeParse(""))).toBe("Enter a new password.")
  })

  it("counts code points, so 8 emoji pass where 7 don't", () => {
    expect(firstError(newPasswordField.safeParse("😀".repeat(7)))).toBe("Use at least 8 characters.")
    expect(newPasswordField.safeParse("😀".repeat(8)).success).toBe(true)
  })

  it("refuses more than 128 characters", () => {
    expect(firstError(newPasswordField.safeParse("a".repeat(129)))).toBe("Use 128 characters or fewer.")
    expect(newPasswordField.safeParse("a".repeat(128)).success).toBe(true)
  })
})

describe("emailField", () => {
  it("asks for an email when the field is empty", () => {
    expect(firstError(emailField.safeParse(""))).toBe("Enter your email.")
  })

  it("refuses an address without a domain", () => {
    expect(firstError(emailField.safeParse("sam@"))).toBe("Enter an email address like sam@example.com.")
  })

  it("accepts a valid address", () => {
    expect(emailField.parse("sam@example.com")).toBe("sam@example.com")
  })
})
