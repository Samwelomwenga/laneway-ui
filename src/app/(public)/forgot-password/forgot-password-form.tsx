"use client"

import { useActionState, useId } from "react"
import { requestPasswordReset } from "@/app/(public)/forgot-password/actions"
import { FooterLink, footerLinkClassName } from "@/components/auth/footer-link"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { Notice } from "@/components/auth/notice"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { accountFreeCopy } from "@/lib/auth/error-copy"

export function ForgotPasswordForm() {
  const emailId = useId()
  const [state, action, pending] = useActionState(requestPasswordReset, { status: "idle", email: "", attempt: 0 })

  if (state.status === "sent") {
    return (
      <>
        <h1 className="text-display text-balance">Check your email</h1>
        <p className="mt-2 text-body text-pretty text-muted-foreground">{accountFreeCopy.resetLinkSent(state.email)}</p>
        <Notice className="mt-section-gap">No email after a few minutes? Check spam, then make sure you typed the address you signed up with.</Notice>
        <div className="mt-section-gap flex flex-col gap-2 text-meta text-muted-foreground">
          <FooterLink href="/sign-in">Back to sign in</FooterLink>
          <a className={footerLinkClassName} href="/forgot-password">Try a different email</a>
        </div>
      </>
    )
  }

  return (
    <>
      <h1 className="text-display text-balance">Forgot your password?</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Enter your email and we'll send you a link to pick a new one.</p>
      {state.status === "tooManyRequests" && <TooManyRequestsNotice seconds={state.retryAfterSeconds} attempt={state.attempt} />}
      {state.status === "failed" && <FailedNotice />}
      <form action={action} className="mt-section-gap">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={emailId}>Email</FieldLabel>
            <Input id={emailId} name="email" type="email" autoComplete="email" required defaultValue={state.email} />
          </Field>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending
              ? "One moment…"
              : "Send reset link"}
          </Button>
        </FieldGroup>
      </form>
      <p className="mt-section-gap text-meta text-muted-foreground">
        <FooterLink href="/sign-in">Back to sign in</FooterLink>
      </p>
    </>
  )
}
