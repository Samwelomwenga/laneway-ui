"use client"

import { Notice } from "@/components/auth/notice"
import { useCountdown } from "@/hooks/use-countdown"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { emailLinkFailure } from "@/lib/auth/form-state"

/** `submittedAt` restarts the countdown when a new submit gets the same `seconds` back. */
export function TooManyRequestsNotice({ seconds, submittedAt }: Readonly<{ seconds: number, submittedAt: number }>) {
  const left = useCountdown(seconds, submittedAt)
  if (left <= 0) {
    return null
  }
  return <Notice tone="error" className="mt-section-gap">{tooManyRequestsCopy(left)}</Notice>
}

export function FailedNotice() {
  return <Notice tone="error" className="mt-section-gap">{FALLBACK_ERROR_COPY}</Notice>
}

export function EmailRequestFailedNotice({ error, submittedAt }: Readonly<{ error: Error, submittedAt: number }>) {
  const failure = emailLinkFailure(error)
  return failure.status === "tooManyRequests"
    ? <TooManyRequestsNotice seconds={failure.retryAfterSeconds} submittedAt={submittedAt} />
    : <FailedNotice />
}
