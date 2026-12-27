import type { PasswordCheckedFailure } from "@/types/auth"
import { ApiError } from "@/lib/api/errors"
import { copyForError, lastAdminCopy } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-state"
import { refusedPlaces } from "@/lib/auth/last-admin"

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
  const soleAdminOf = refusedPlaces(error)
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
