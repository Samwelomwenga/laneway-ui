"use client"

import type { ResendState } from "@/lib/auth/email-link-actions"
import { startTransition, useActionState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { resendVerification } from "@/lib/auth/email-link-actions"

const ASKING: ResendState = { step: "asking" }

export function ResendVerificationForm() {
  const [state, submit, isPending] = useActionState(resendVerification, ASKING)

  if (state.step === "sent") {
    return (
      <p role="status" className="max-w-sm text-body text-muted-foreground">
        If that email is waiting to be verified, a fresh link is on its way.
      </p>
    )
  }

  const invalid = state.error !== undefined

  return (
    <form
      className="flex w-full max-w-sm flex-col gap-3 text-left"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        startTransition(() => submit(form))
      }}
    >
      <Field data-invalid={invalid ? true : undefined}>
        <FieldLabel htmlFor="resend-email">Email</FieldLabel>
        <Input
          id="resend-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          disabled={isPending}
          aria-describedby={invalid ? "resend-email-error" : undefined}
        />
        {invalid && <FieldError id="resend-email-error">{state.error}</FieldError>}
      </Field>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Sending…" : "Send a new link"}
      </Button>
    </form>
  )
}
