import { ApiError } from "@/lib/api/errors"

type Code = { field: string | null, code: string, message?: string }

export function apiError(status: number, errors: Code[] = [], retryAfterSeconds: number | null = null): ApiError {
  return new ApiError({
    status,
    message: "",
    errors: errors.map(error => ({ message: "", ...error })),
    traceId: null,
    retryAfterSeconds,
  })
}
