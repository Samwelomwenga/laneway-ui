"use client"

import type { ForgotPasswordState } from "@/app/(public)/forgot-password/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { startTransition, useActionState, useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { requestPasswordReset } from "@/app/(public)/forgot-password/actions"
import { FooterButton, FooterLink } from "@/components/auth/footer-link"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { Notice } from "@/components/auth/notice"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { accountFreeCopy } from "@/lib/auth/error-copy"
import { emailField } from "@/lib/auth/form-fields"
import { formDataOf } from "@/lib/auth/form-values"

const FORGOT_FIELDS = z.object({ email: emailField })

const IDLE: ForgotPasswordState = { status: "idle", email: "", attempt: 0 }

export function ForgotPasswordForm() {
  const [round, setRound] = useState(0)
  return <ForgotPassword key={round} onTryAgain={() => setRound(current => current + 1)} />
}

function ForgotPassword({ onTryAgain }: Readonly<{ onTryAgain: () => void }>) {
  const [state, run, pending] = useActionState(requestPasswordReset, IDLE)
  const form = useForm({
    resolver: zodResolver(FORGOT_FIELDS),
    defaultValues: { email: "" },
  })

  if (state.status === "sent") {
    return <ResetLinkSent email={state.email} onTryAgain={onTryAgain} />
  }

  return (
    <>
      <h1 className="text-display text-balance">Forgot your password?</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Enter your email and we'll send you a link to pick a new one.</p>
      <RequestResult state={state} />
      <FormProvider {...form}>
        <form
          noValidate
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              startTransition(() => run(formDataOf(values)))
            })(event)
          }}
        >
          <FieldGroup>
            <TextField name="email" label="Email" type="email" autoComplete="email" />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending
                ? "One moment…"
                : "Send reset link"}
            </Button>
          </FieldGroup>
        </form>
      </FormProvider>
      <p className="mt-section-gap text-meta text-muted-foreground">
        <FooterLink href="/sign-in">Back to sign in</FooterLink>
      </p>
    </>
  )
}

function RequestResult({ state }: Readonly<{ state: ForgotPasswordState }>) {
  switch (state.status) {
    case "tooManyRequests":
      return <TooManyRequestsNotice seconds={state.retryAfterSeconds} attempt={state.attempt} />
    case "failed":
      return <FailedNotice />
    case "idle":
    case "sent":
      return null
  }
}

function ResetLinkSent({ email, onTryAgain }: Readonly<{ email: string, onTryAgain: () => void }>) {
  return (
    <>
      <h1 className="text-display text-balance">Check your email</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">{accountFreeCopy.resetLinkSent(email)}</p>
      <Notice className="mt-section-gap">No email after a few minutes? Check spam, then make sure you typed the address you signed up with.</Notice>
      <div className="mt-section-gap flex flex-col gap-2 text-meta text-muted-foreground">
        <FooterLink href="/sign-in">Back to sign in</FooterLink>
        <FooterButton onClick={onTryAgain}>Try a different email</FooterButton>
      </div>
    </>
  )
}
