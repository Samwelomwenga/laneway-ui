import { ApiError } from "@/lib/api/errors"
import { copyForError, lastAdminCopy } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-state"

export type PasswordCheckedFailure
  = | { reason: "invalid", errors: Partial<Record<string, string>> }
    | { reason: "blocked", retryAfterSeconds: number }
    | { reason: "refused", message: string }
    | { reason: "failed" }

const FAILED = { reason: "failed" } as const

export function passwordCheckedFailure(error: Error): PasswordCheckedFailure {
  if (!(error instanceof ApiError)) {
    return FAILED
  }
  if (error.status === 429) {
    return {
      reason: "blocked",
      retryAfterSeconds: retryAfterOf(error),
    }
  }
  const soleAdminOf = error.errors.filter(entry => entry.code === "lastAdmin").flatMap(entry => quotedName(entry.message) ?? [])
  if (soleAdminOf.length > 0) {
    return {
      reason: "refused",
      message: lastAdminCopy(soleAdminOf),
    }
  }
  const errors: Partial<Record<string, string>> = {}
  for (const entry of error.errors) {
    if (entry.field !== null) {
      errors[entry.field] = copyForError(entry)
    }
  }
  return Object.keys(errors).length > 0
    ? { reason: "invalid", errors }
    : FAILED
}

/** laneway-api names the place only inside its message, as `the board 'Roadmap'`. */
function quotedName(message: string): string | null {
  const first = message.indexOf("'")
  const last = message.lastIndexOf("'")
  return last > first
    ? message.slice(first + 1, last)
    : null
}
