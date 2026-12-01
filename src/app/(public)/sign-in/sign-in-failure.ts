import { ApiError } from "@/lib/api/errors"
import { tooManyRequestsOr } from "@/lib/auth/form-state"

export type SignInFailure = ReturnType<typeof signInFailure>

export function signInFailure(error: Error) {
  if (error instanceof ApiError && error.status === 401) {
    return { status: "incorrect" } as const
  }
  if (error instanceof ApiError && error.status === 403) {
    return error.hasCode("emailNotVerified")
      ? { status: "unverified" } as const
      : { status: "failed" } as const
  }
  return tooManyRequestsOr(error, "failed")
}
