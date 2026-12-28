import type { SignUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"

export function SignUpResult({ failure, submittedAt }: Readonly<{ failure: SignUpFailure, submittedAt: number }>) {
  switch (failure.status) {
    case "tooManyRequests":
      return <TooManyRequestsNotice seconds={failure.retryAfterSeconds} submittedAt={submittedAt} />
    case "failed":
      return <FailedNotice />
    case "staleTerms":
      return null
    case "rejected":
      return "formError" in failure
        ? <FailedNotice />
        : null
  }
}
