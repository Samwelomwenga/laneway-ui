"use client"

import type { EmailLinkReply } from "@/lib/auth/form-state"
import { Button } from "@/components/ui/button"
import { useResendVerification } from "@/hooks/use-auth"
import { useCountdown } from "@/hooks/use-countdown"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { emailLinkFailure } from "@/lib/auth/form-state"
import { formatClock } from "@/lib/clock"

const RESEND_COOLDOWN_SECONDS = 60

type ResendState = { status: "idle" } | EmailLinkReply

function cooldownSeconds(state: ResendState): number {
  switch (state.status) {
    case "sent":
      return RESEND_COOLDOWN_SECONDS
    case "tooManyRequests":
      return state.retryAfterSeconds
    case "idle":
    case "failed":
      return 0
  }
}

function resendState({ isSuccess, error }: Readonly<{ isSuccess: boolean, error: Error | null }>): ResendState {
  if (isSuccess) {
    return { status: "sent" }
  }
  return error === null
    ? { status: "idle" }
    : emailLinkFailure(error)
}

type ResendVerificationButtonProps = Readonly<{
  email: string
  className?: string
}>

export function ResendVerificationButton({ email, className }: ResendVerificationButtonProps) {
  const resend = useResendVerification()
  const state = resendState(resend)
  const left = useCountdown(cooldownSeconds(state), resend.isPending ? null : resend.submittedAt)
  const coolingDown = left > 0

  return (
    <div className={className}>
      <div className="flex flex-col gap-1.5">
        <Button
          variant="secondary"
          type="button"
          className="w-full"
          disabled={resend.isPending || coolingDown}
          onClick={() => resend.mutate(email)}
        >
          {coolingDown
            ? `Send again in ${formatClock(left)}`
            : "Send the link again"}
        </Button>
        <ResendLine state={state} left={left} />
      </div>
    </div>
  )
}

function ResendLine({ state, left }: Readonly<{ state: ResendState, left: number }>) {
  switch (state.status) {
    case "failed":
      return <p role="alert" className="text-meta text-destructive">{FALLBACK_ERROR_COPY}</p>
    case "sent":
      return left > 0
        ? <p role="status" className="text-meta text-muted-foreground">Sent. Check your inbox, and your spam folder.</p>
        : null
    case "tooManyRequests":
      return left > 0
        ? <p role="alert" className="text-meta text-destructive">{tooManyRequestsCopy(left)}</p>
        : null
    case "idle":
      return null
  }
}
