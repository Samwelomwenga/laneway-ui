"use client"

import type { ResendState, SignInState } from "@/app/(public)/sign-in/sign-in-state"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useId } from "react"
import { resendVerification, signIn } from "@/app/(public)/sign-in/actions"
import { SignInNoticeView } from "@/app/(public)/sign-in/sign-in-notice-view"
import { attemptOf } from "@/app/(public)/sign-in/sign-in-state"
import { StoredSignInNotice } from "@/app/(public)/sign-in/stored-sign-in-notice"
import { FooterLink } from "@/components/auth/footer-link"
import { Notice } from "@/components/auth/notice"
import { PasswordInput } from "@/components/auth/password-input"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useCountdown } from "@/hooks/use-countdown"
import { useHydrated } from "@/hooks/use-hydrated"
import { postAuthMessage, subscribeToAuthMessages } from "@/lib/auth/broadcast"
import { copyForError, signInBlockHint, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { signInNotice } from "@/lib/auth/sign-in-notice"

const RESEND_COOLDOWN_SECONDS = 60

const FALLBACK_COPY = copyForError({ field: null, code: "unknown" })

type SignInFormProps = Readonly<{
  returnTo: string
  sessionEnded: boolean
}>

export function SignInForm({ returnTo, sessionEnded }: SignInFormProps) {
  const router = useRouter()
  const emailId = useId()
  const passwordId = useId()
  const [state, signInAction, pending] = useActionState(signIn, { status: "idle", email: "", attempt: 0 })
  const [resendState, resendAction, resendPending] = useActionState(resendVerification, { status: "idle" })
  const hydrated = useHydrated()

  useEffect(() => subscribeToAuthMessages((message) => {
    if (message.type === "signed-in") {
      location.reload()
    }
  }), [])

  useEffect(() => {
    if (state.status === "signedIn") {
      postAuthMessage({ type: "signed-in" })
      router.replace(state.returnTo)
    }
  }, [state, router])

  const email = "email" in state
    ? state.email
    : ""

  return (
    <>
      <SignInNotice sessionEnded={sessionEnded} />
      <SignInResult state={state} />
      <UnverifiedNotice signInState={state} resendState={resendState} resendAction={resendAction} resendPending={resendPending} />
      <form action={signInAction} className="mt-section-gap">
        <input type="hidden" name="returnTo" value={returnTo} />
        {hydrated && <input type="hidden" name="navigation" value="client" />}
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={emailId}>Email</FieldLabel>
            <Input id={emailId} name="email" type="email" autoComplete="email" required defaultValue={email} />
          </Field>
          <Field>
            <FieldLabel htmlFor={passwordId}>Password</FieldLabel>
            <PasswordInput id={passwordId} name="password" autoComplete="current-password" required />
          </Field>
          <Button type="submit" className="w-full" disabled={pending || state.status === "signedIn"}>
            {pending || state.status === "signedIn"
              ? "One moment…"
              : "Sign in"}
          </Button>
        </FieldGroup>
      </form>
    </>
  )
}

function SignInNotice({ sessionEnded }: Readonly<{ sessionEnded: boolean }>) {
  const serverNotice = signInNotice({ sessionEnded, kicked: null, lost: [] })
  return (
    <ClientOnly fallback={serverNotice && <SignInNoticeView notice={serverNotice} />}>
      <StoredSignInNotice sessionEnded={sessionEnded} />
    </ClientOnly>
  )
}

function SignInResult({ state }: Readonly<{ state: SignInState }>) {
  if (state.status === "incorrect") {
    return (
      <Notice tone="error" className="mt-section-gap">
        {copyForError({ field: null, code: "invalidCredentials" })}
        <span className="mt-1.5 block text-meta text-muted-foreground">
          {signInBlockHint.text}
          {" "}
          <FooterLink href={signInBlockHint.link.href}>{signInBlockHint.link.text}</FooterLink>
        </span>
      </Notice>
    )
  }
  if (state.status === "tooManyRequests") {
    return <TooManyRequests seconds={state.retryAfterSeconds} attempt={state.attempt} />
  }
  if (state.status === "failed") {
    return <Notice tone="error" className="mt-section-gap">{FALLBACK_COPY}</Notice>
  }
  return null
}

function TooManyRequests({ seconds, attempt }: Readonly<{ seconds: number, attempt: number }>) {
  const left = useCountdown(seconds, attempt)
  if (left <= 0) {
    return null
  }
  return <Notice tone="error" className="mt-section-gap">{tooManyRequestsCopy(left)}</Notice>
}

type UnverifiedNoticeProps = Readonly<{
  signInState: SignInState
  resendState: ResendState
  resendAction: (formData: FormData) => void
  resendPending: boolean
}>

function emailAwaitingVerification(signInState: SignInState, resendState: ResendState): string | null {
  if (resendState.status !== "idle") {
    return resendState.email
  }
  return signInState.status === "unverified"
    ? signInState.email
    : null
}

function UnverifiedNotice({ signInState, resendState, resendAction, resendPending }: UnverifiedNoticeProps) {
  const email = emailAwaitingVerification(signInState, resendState)
  if (email === null) {
    return null
  }
  return (
    <Notice className="mt-section-gap">
      Confirm your email first. Open the link we sent to
      {" "}
      <strong className="font-semibold">{email}</strong>
      {" "}
      when you signed up.
      <form action={resendAction} className="mt-2">
        <input type="hidden" name="resendTo" value={email} />
        <ResendButton state={resendState} pending={resendPending} />
      </form>
    </Notice>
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
