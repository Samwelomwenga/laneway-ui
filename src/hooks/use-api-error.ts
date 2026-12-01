import { ApiError, NetworkError } from "@/lib/api/errors"
import { copyForError, FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-state"

const NETWORK_ERROR_COPY = "Couldn't reach Laneway. Check your connection and try again."

export function apiErrorCopy(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return tooManyRequestsCopy(retryAfterOf(error))
    }
    const [first] = error.errors
    return first === undefined
      ? FALLBACK_ERROR_COPY
      : copyForError(first)
  }
  return error instanceof NetworkError
    ? NETWORK_ERROR_COPY
    : FALLBACK_ERROR_COPY
}
