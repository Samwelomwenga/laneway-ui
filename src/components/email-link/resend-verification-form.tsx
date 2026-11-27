"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { resendVerification } from "@/lib/auth/email-link-actions"

type ResendState = { step: "idle" | "sending" | "sent", error?: string }

export function ResendVerificationForm() {
  const [state, setState] = useState<ResendState>({ step: "idle" })

  if (state.step === "sent") {
    return (
      <p role="status" className="max-w-sm text-body text-muted-foreground">
        If that email is waiting to be verified, a fresh link is on its way.
      </p>
    )
  }

  const sending = state.step === "sending"

  async function send(email: string) {
    setState({ step: "sending" })
    const result = await resendVerification(email)
    setState(result.sent
      ? { step: "sent" }
      : { step: "idle", error: result.error })
  }

  return (
    <form
      className="flex w-full max-w-sm flex-col gap-3 text-left"
      onSubmit={(event) => {
        event.preventDefault()
        void send(String(new FormData(event.currentTarget).get("email") ?? ""))
      }}
    >
      <Field data-invalid={state.error === undefined
        ? undefined
        : true}
      >
        <FieldLabel htmlFor="resend-email">Email</FieldLabel>
        <Input
          id="resend-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          disabled={sending}
          aria-describedby={state.error === undefined
            ? undefined
            : "resend-email-error"}
        />
        {state.error !== undefined && <FieldError id="resend-email-error">{state.error}</FieldError>}
      </Field>
      <Button type="submit" disabled={sending}>
        {sending ? "Sending…" : "Send a new link"}
      </Button>
    </form>
  )
}
