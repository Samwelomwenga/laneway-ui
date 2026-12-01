import type { ApiFieldError } from "@/types/api/errors"
import { ApiError } from "@/lib/api/errors"
import { copyForError, FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"

const PASSWORD_FIELDS = ["recentPassword", "newPassword"] as const

type PasswordField = typeof PASSWORD_FIELDS[number]

type FieldErrors = Partial<Record<PasswordField, string>>

export type LinkOutcome
  = | { phase: "dead" }
    | { phase: "taken" }
    | { phase: "ready", errors: FieldErrors, formError?: string }

export function linkOutcome(error: Error): LinkOutcome {
  const errors = error instanceof ApiError
    ? error.errors
    : []
  if (errors.some(error => error.code === "invalidToken")) {
    return { phase: "dead" }
  }
  if (errors.some(error => error.code === "duplicate")) {
    return { phase: "taken" }
  }
  const byField = fieldErrors(errors)
  return Object.keys(byField).length > 0
    ? { phase: "ready", errors: byField }
    : { phase: "ready", errors: {}, formError: FALLBACK_ERROR_COPY }
}

function fieldErrors(errors: ApiFieldError[]): FieldErrors {
  const byField: FieldErrors = {}
  for (const error of errors) {
    if (isPasswordField(error.field)) {
      byField[error.field] ??= copyForError(error)
    }
  }
  return byField
}

function isPasswordField(field: string | null): field is PasswordField {
  return PASSWORD_FIELDS.includes(field as PasswordField)
}
