"use client"

import { Notice } from "@/components/auth/notice"
import { useCountdown } from "@/hooks/use-countdown"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"

export function TooManyRequestsNotice({ seconds, attempt }: Readonly<{ seconds: number, attempt: number }>) {
  const left = useCountdown(seconds, attempt)
  if (left <= 0) {
    return null
  }
  return <Notice tone="error" className="mt-section-gap">{tooManyRequestsCopy(left)}</Notice>
}

export function FailedNotice() {
  return <Notice tone="error" className="mt-section-gap">{FALLBACK_ERROR_COPY}</Notice>
}
