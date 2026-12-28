import type { SignUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { signUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { ApiError } from "@/lib/api/errors"

export type DeadReason = "noSignUp" | "taken"

export function googleSignUpFailure(error: Error): SignUpFailure | { status: "dead", reason: DeadReason } {
  if (error instanceof ApiError) {
    if (error.hasCode("noGoogleSignUp")) {
      return { status: "dead", reason: "noSignUp" }
    }
    // On a 409 from `POST /auth/google/sign-up`, a null field means someone took the Google identity or its email.
    if (error.errors.some(({ field, code }) => field === null && code === "duplicate")) {
      return { status: "dead", reason: "taken" }
    }
  }
  return signUpFailure(error)
}
