import { z } from "zod"
import { copyForError } from "@/lib/auth/error-copy"

// laneway-api's `Passwords.MinimumLength` and `MaximumLength`, counted in code points like `Passwords.Length`.
const MINIMUM_LENGTH = 8
const MAXIMUM_LENGTH = 128

function codePoints(value: string): number {
  return [...value].length
}

export const noFields = z.object({})

export const newPasswordField = z
  .string()
  .min(1, { error: "Enter a new password." })
  .refine(value => codePoints(value) >= MINIMUM_LENGTH, {
    error: copyForError({ field: "newPassword", code: "tooShort" }),
  })
  .refine(value => codePoints(value) <= MAXIMUM_LENGTH, {
    error: copyForError({ field: "newPassword", code: "tooLong" }),
  })

export const emailField = z.email({
  error: issue => issue.input === ""
    ? "Enter your email."
    : "Enter an email address like sam@example.com.",
})
