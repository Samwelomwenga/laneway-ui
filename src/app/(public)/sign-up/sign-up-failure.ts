import type { ApiFieldError } from "@/types/api/errors"
import { ApiError } from "@/lib/api/errors"
import { copyForError, FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { tooManyRequestsOr } from "@/lib/auth/form-state"
import { USERNAME_COPY } from "@/lib/auth/username"

type SignUpFieldErrors = Partial<Record<"username" | "password", string>>

export type SignUpFailure = ReturnType<typeof signUpFailure>

export function signUpFailure(error: Error) {
  const refused = error instanceof ApiError && (error.status === 400 || error.status === 409)
  if (refused) {
    if (error.errors.some(({ code }) => code === "staleTerms")) {
      return { status: "staleTerms" } as const
    }
    return error.errors.length > 0
      ? rejection(error.errors)
      : { status: "failed" } as const
  }
  return tooManyRequestsOr(error, "failed")
}

function rejection(errors: readonly ApiFieldError[]) {
  const byField: SignUpFieldErrors = {}
  let unplaced = false
  for (const error of errors) {
    switch (error.field) {
      case "username":
        byField.username ??= error.code === "duplicate"
          ? USERNAME_COPY.taken
          : USERNAME_COPY.format
        break
      case "password":
        byField.password ??= copyForError(error)
        break
      case null:
      default:
        unplaced = true
    }
  }
  return {
    status: "rejected",
    errors: byField,
    ...(unplaced && { formError: FALLBACK_ERROR_COPY }),
  } as const
}
