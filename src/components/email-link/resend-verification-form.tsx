"use client"

import type { FieldErrors } from "react-hook-form"
import type { ResendState } from "@/lib/auth/email-link-actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { startTransition, useActionState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { resendVerification } from "@/lib/auth/email-link-actions"
import { emailField } from "@/lib/auth/form-fields"

const RESEND_FIELDS = z.object({ email: emailField })

type Resend = ResendState & Readonly<{ fieldErrors?: FieldErrors<z.infer<typeof RESEND_FIELDS>> }>

const ASKING: Resend = { step: "asking" }

export function ResendVerificationForm() {
  const [state, run, isPending] = useActionState(async (previous: Resend, data: FormData): Promise<Resend> => {
    const next = await resendVerification(previous, data)
    return next.step === "asking" && next.error !== undefined
      ? {
          ...next,
          fieldErrors: {
            email: { type: "server", message: next.error },
          },
        }
      : next
  }, ASKING)

  const form = useForm({
    resolver: zodResolver(RESEND_FIELDS),
    defaultValues: { email: "" },
    errors: state.fieldErrors,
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
        <form
          noValidate
          className="flex w-full max-w-sm flex-col gap-3 text-left"
          onSubmit={(event) => {
            void form.handleSubmit(({ email }) => {
              const data = new FormData()
              data.set("email", email)
              startTransition(() => run(data))
            })(event)
          }}
        >
          <fieldset disabled={isPending} className="contents">
            <Controller
              control={form.control}
              name="email"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || undefined}>
                  <FieldLabel htmlFor="resend-email">Email</FieldLabel>
                  <Input
                    {...field}
                    id="resend-email"
                    type="email"
                    autoComplete="email"
                    aria-invalid={fieldState.invalid || undefined}
                    aria-describedby={fieldState.invalid ? "resend-email-error" : undefined}
                  />
                  <FieldError id="resend-email-error">{fieldState.error?.message}</FieldError>
                </Field>
              )}
            />
          </fieldset>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Sending…" : "Send a new link"}
          </Button>
        </form>
      )
  }
}
