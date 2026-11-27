"use client"

import type { SignInState } from "@/app/(public)/sign-in/sign-in-state"
import type { ResendState } from "@/lib/auth/form-state"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useId } from "react"
import { signIn } from "@/app/(public)/sign-in/actions"
import { SignInNoticeView } from "@/app/(public)/sign-in/sign-in-notice-view"
import { StoredSignInNotice } from "@/app/(public)/sign-in/stored-sign-in-notice"
import { FooterLink } from "@/components/auth/footer-link"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { Notice } from "@/components/auth/notice"
import { PasswordInput } from "@/components/auth/password-input"
import { ResendForm } from "@/components/auth/resend-form"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useHydrated } from "@/hooks/use-hydrated"
import { postAuthMessage, subscribeToAuthMessages } from "@/lib/auth/broadcast"
import { copyForError, signInBlockHint } from "@/lib/auth/error-copy"
import { resendVerification } from "@/lib/auth/resend-verification"
import { signInNotice } from "@/lib/auth/sign-in-notice"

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
    return <TooManyRequestsNotice seconds={state.retryAfterSeconds} attempt={state.attempt} />
  }
  if (state.status === "failed") {
    return <FailedNotice />
  }
  return null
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
      <ResendForm email={email} state={resendState} action={resendAction} pending={resendPending} className="mt-2" />
    </Notice>
  )
}
