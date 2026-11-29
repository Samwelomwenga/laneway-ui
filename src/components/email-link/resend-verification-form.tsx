"use client"

import type { FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { startTransition, useActionState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { resendVerification } from "@/lib/auth/email-link-actions"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { emailField } from "@/lib/auth/form-fields"

const RESEND_FIELDS = z.object({ email: emailField })

type Resend
  = | { step: "asking", fieldErrors?: FieldErrors<z.infer<typeof RESEND_FIELDS>> }
    | { step: "sent" }

const ASKING: Resend = { step: "asking" }

function asking(message: string): Resend {
  return {
    step: "asking",
    fieldErrors: {
      email: { type: "server", message },
    },
  }
}

export function ResendVerificationForm() {
  const [state, run, isPending] = useActionState(async (_previous: Resend, email: string): Promise<Resend> => {
    const reply = await resendVerification(email)
    switch (reply.status) {
      case "sent":
        return { step: "sent" }
      case "tooManyRequests":
        return asking(tooManyRequestsCopy(reply.retryAfterSeconds))
      case "failed":
        return asking(FALLBACK_ERROR_COPY)
    }
  }, ASKING)

  const form = useForm({
    resolver: zodResolver(RESEND_FIELDS),
    defaultValues: { email: "" },
    errors: state.step === "asking"
      ? state.fieldErrors
      : undefined,
  })

  switch (state.step) {
    case "sent":
      return (
        <p role="status" className="max-w-sm text-body text-muted-foreground">
          If that email is waiting to be verified, a fresh link is on its way.
        </p>
      )
    case "asking":
      return (
        <FormProvider {...form}>
          <form
            noValidate
            className="flex w-full max-w-sm flex-col gap-3 text-left"
            onSubmit={(event) => {
              void form.handleSubmit(({ email }) => {
                startTransition(() => run(email))
              })(event)
            }}
          >
            <fieldset disabled={isPending} className="contents">
              <TextField name="email" label="Email" type="email" autoComplete="email" />
            </fieldset>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Sending…" : "Send a new link"}
            </Button>
          </form>
        </FormProvider>
      )
  }
}
