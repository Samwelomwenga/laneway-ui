import type { ApiError } from "@/lib/auth/error-copy"
import { copyForError, FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"

export type LinkReply = {
  status: number
  errors: ApiError[]
}

const PASSWORD_FIELDS = ["recentPassword", "newPassword"] as const

export type PasswordField = typeof PASSWORD_FIELDS[number]

export type FieldErrors = Partial<Record<PasswordField, string>>

export type LinkOutcome
  = | { phase: "done" }
    | { phase: "dead" }
    | { phase: "taken" }
    | { phase: "ready", errors: FieldErrors, formError?: string }

export function linkOutcome({ status, errors }: LinkReply): LinkOutcome {
  if (status >= 200 && status < 300) {
    return { phase: "done" }
  }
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

function fieldErrors(errors: ApiError[]): FieldErrors {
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
