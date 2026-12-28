import type { PasswordCheckedFailure } from "@/types/auth"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { ApiError, needsPassword } from "@/lib/api/errors"
import { copyForError, lastAdminCopy } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-state"
import { refusedPlaces } from "@/lib/auth/last-admin"

/**
 * For a request sent without a password. Its 429 is a rate limit, never a sign-in block, because the
 * user has no password to get wrong.
 */
export function confirmedRefusalCopy(error: Error): string | null {
  if (needsPassword(error)) {
    return copyForError({ field: null, code: "hasPassword" })
  }
  return error instanceof ApiError && error.status === 429
    ? apiErrorCopy(error)
    : null
}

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
