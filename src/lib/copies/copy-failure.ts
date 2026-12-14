import type { ApiFieldError } from "@/types/api/errors"
import { ApiError, SessionEndedError } from "@/lib/api/errors"

type CopyField = "title" | "listId" | "name" | "boardId" | "workspaceId"

type CopyFailure
  = | { field: CopyField, message: string }
    | { notice: string }

const FIELDS = new Set<string | null>([
  "title",
  "listId",
  "name",
  "boardId",
  "workspaceId",
] satisfies CopyField[])

const REFUSAL_CODES = ["archived", "limitReached"]

type FieldFailure = ApiFieldError & { field: CopyField }

function onCopyField(fieldError: ApiFieldError): fieldError is FieldFailure {
  return FIELDS.has(fieldError.field)
}

function isRefusal(error: ApiError) {
  return error.status === 403
    || error.status === 429
    || (error.status === 409 && REFUSAL_CODES.some(code => error.hasCode(code)))
}

export function copyFailure(error: Error | null, fallback: string): CopyFailure | undefined {
  if (error === null || error instanceof SessionEndedError)
    return undefined
  if (!(error instanceof ApiError))
    return { notice: fallback }
  const onField = error.status === 400
    ? error.errors.find(onCopyField)
    : undefined
  if (onField)
    return { field: onField.field, message: onField.message }
  return {
    notice: isRefusal(error)
      ? error.message
      : fallback,
  }
}
