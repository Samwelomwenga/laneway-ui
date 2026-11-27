"use client"

import type { ResendState } from "@/lib/auth/form-state"
import { Button } from "@/components/ui/button"
import { useCountdown } from "@/hooks/use-countdown"
import { useHydrated } from "@/hooks/use-hydrated"
import { copyForError, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { attemptOf } from "@/lib/auth/form-state"

const RESEND_COOLDOWN_SECONDS = 60

const FALLBACK_COPY = copyForError({ field: null, code: "unknown" })

type ResendFormProps = Readonly<{
  email: string
  state: ResendState
  action: (formData: FormData) => void
  pending: boolean
  className?: string
}>

export function ResendForm({ email, state, action, pending, className }: ResendFormProps) {
  return (
    <form action={action} className={className}>
      <input type="hidden" name="resendTo" value={email} />
      <ResendButton state={state} pending={pending} />
    </form>
  )
}

function resendCooldownSeconds(state: ResendState): number {
  if (state.status === "sent") {
    return RESEND_COOLDOWN_SECONDS
  }
  return state.status === "tooManyRequests"
    ? state.retryAfterSeconds
    : 0
}

function ResendButton({ state, pending }: Readonly<{ state: ResendState, pending: boolean }>) {
  const left = useCountdown(resendCooldownSeconds(state), attemptOf(state))
  const canCountDown = useHydrated()
  const coolingDown = canCountDown && left > 0
  return (
    <div className="flex flex-col gap-1.5">
      <Button variant="secondary" type="submit" className="w-full" disabled={pending || coolingDown}>
        {coolingDown
          ? `Send again in ${formatClock(left)}`
          : "Send the link again"}
      </Button>
      <ResendLine state={state} left={left} />
    </div>
  )
}

function ResendLine({ state, left }: Readonly<{ state: ResendState, left: number }>) {
  if (state.status === "failed") {
    return <p role="alert" className="text-meta text-destructive">{FALLBACK_COPY}</p>
  }
  if (left <= 0) {
    return null
  }
  return state.status === "sent"
    ? <p role="status" className="text-meta text-muted-foreground">Sent. Check your inbox, and your spam folder.</p>
    : <p role="alert" className="text-meta text-destructive">{tooManyRequestsCopy(left)}</p>
}

function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}
