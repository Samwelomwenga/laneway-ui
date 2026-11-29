"use client"

import type { Attempt, EmailLinkReply } from "@/lib/auth/form-state"
import { startTransition, useActionState } from "react"
import { Button } from "@/components/ui/button"
import { useCountdown } from "@/hooks/use-countdown"
import { resendVerification } from "@/lib/auth/email-link-actions"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"

const RESEND_COOLDOWN_SECONDS = 60

type ResendState = Attempt & ({ status: "idle" } | EmailLinkReply)

const IDLE: ResendState = { status: "idle", attempt: 0 }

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

type ResendVerificationButtonProps = Readonly<{
  email: string
  className?: string
}>

export function ResendVerificationButton({ email, className }: ResendVerificationButtonProps) {
  const [state, resend, pending] = useActionState(async (previous: ResendState): Promise<ResendState> => ({
    attempt: previous.attempt + 1,
    ...await resendVerification(email),
  }), IDLE)
  const left = useCountdown(cooldownSeconds(state), state.attempt)
  const coolingDown = left > 0

  return (
    <div className={className}>
      <div className="flex flex-col gap-1.5">
        <Button
          variant="secondary"
          type="button"
          className="w-full"
          disabled={pending || coolingDown}
          onClick={() => startTransition(resend)}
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

function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}
