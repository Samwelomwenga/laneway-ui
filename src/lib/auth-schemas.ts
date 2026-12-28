import type { ProofKind } from "@/types/auth"
import { z } from "zod"
import { copyForError } from "@/lib/auth/error-copy"
import { isUsername, normalizeUsername, USERNAME_COPY } from "@/lib/auth/username"

// laneway-api's `Passwords.MinimumLength` and `MaximumLength`, counted in code points like `Passwords.Length`.
const MINIMUM_LENGTH = 8
const MAXIMUM_LENGTH = 128

function codePoints(value: string): number {
  return [...value].length
}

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

const passwordField = z.string().min(1, { error: "Enter your password." })

const proofFields = {
  password: passwordField,
  google: z.undefined(),
}

export const noFieldsSchema = z.object({})

export const emailStepSchema = z.object({ email: emailField })

export const signInSchema = z.object({
  email: emailField,
  password: passwordField,
})

export const newUserSchema = z.object({
  firstName: z.string().trim().min(1, { error: "Enter your first name." }),
  lastName: z.string().trim().min(1, { error: "Enter your last name." }),
  username: z
    .string()
    .min(1, { error: USERNAME_COPY.empty })
    .refine(value => isUsername(normalizeUsername(value)), { error: USERNAME_COPY.format }),
  termsAccepted: z.boolean(),
  ageConfirmed: z.boolean(),
})

export const signUpSchema = newUserSchema.extend({
  email: emailField,
  password: newPasswordField,
})

export type SignUpValues = z.infer<typeof signUpSchema>

export const forgotPasswordSchema = z.object({ email: emailField })

export const requestDeleteLinkSchema = z.object({ email: emailField })

export const resendVerificationSchema = z.object({ unverifiedEmail: emailField })

export const resetPasswordSchema = z.object({ newPassword: newPasswordField })

export const undoEmailChangeSchema = z.object({
  recentPassword: z.string().min(1, { error: "Enter a password you had before the email changed, or since." }),
  newPassword: newPasswordField,
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, { error: "Enter your current password." }),
  newPassword: newPasswordField,
})

export const addPasswordSchema = z.object({ newPassword: newPasswordField })

export const linkPasswordSchema = z.object({ linkPassword: passwordField })

export function leaveLanewaySchema(proof: ProofKind) {
  return z.object({
    leavePassword: proofFields[proof],
  })
}

export function downloadDataSchema(proof: ProofKind) {
  return z.object({
    exportPassword: proofFields[proof],
  })
}

export function changeEmailSchema(proof: ProofKind) {
  return z.object({
    newEmail: z.email({
      error: issue => issue.input === ""
        ? "Enter the new email."
        : "Enter an email address like sam@example.com.",
    }),
    emailPassword: proofFields[proof],
  })
}

export function pendingEmailSchema(proof: ProofKind) {
  return z.object({
    pendingPassword: proofFields[proof],
  })
}
