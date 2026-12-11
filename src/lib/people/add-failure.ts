import type { AddResult } from "@/types/people"
import { ApiError } from "@/lib/api/errors"

const FIELD_CODES = new Set(["required", "mutuallyExclusive", "notFound"])

export function addFailure(error: unknown): AddResult {
  if (!(error instanceof ApiError))
    return { status: "failed" }
  const [first] = error.errors
  const message = first?.message ?? error.message
  if (error.status === 400 && first !== undefined && FIELD_CODES.has(first.code))
    return { status: "invalid", message }
  return [403, 409, 429].includes(error.status)
    ? { status: "refused", message }
    : { status: "failed" }
}
