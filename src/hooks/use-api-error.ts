import { ApiError, NetworkError } from "@/lib/api/errors"
import { copyForError, FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"

const DEFAULT_RETRY_AFTER_SECONDS = 60

const NETWORK_ERROR_COPY = "Couldn't reach Laneway. Check your connection and try again."

export function apiErrorCopy(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return tooManyRequestsCopy(error.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS)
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
