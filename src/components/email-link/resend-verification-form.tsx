"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { useResendVerification } from "@/hooks/use-auth"
import { resendVerificationSchema } from "@/lib/auth-schemas"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { emailLinkFailure } from "@/lib/auth/form-state"

function emailErrorCopy(error: Error): string {
  const failure = emailLinkFailure(error)
  return failure.status === "tooManyRequests"
    ? tooManyRequestsCopy(failure.retryAfterSeconds)
    : FALLBACK_ERROR_COPY
}

export function ResendVerificationForm({ variant = "default" }: Readonly<{ variant?: "default" | "secondary" }>) {
  const resend = useResendVerification()
  const form = useForm({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: { unverifiedEmail: "" },
  })

  if (resend.isSuccess) {
    return (
      <p role="status" className="text-body text-muted-foreground">
        If that email is waiting to be verified, a fresh link is on its way.
      </p>
    )
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        method="post"
        className="flex w-full flex-col gap-3 text-left"
        onSubmit={(event) => {
          void form.handleSubmit(({ unverifiedEmail }) => {
            resend.mutate(unverifiedEmail, {
              onError: error => form.setError("unverifiedEmail", {
                type: "server",
                message: emailErrorCopy(error),
              }),
            })
          })(event)
        }}
      >
        <fieldset disabled={resend.isPending} className="contents">
          <TextField name="unverifiedEmail" label="Email you signed up with" type="email" autoComplete="email" />
        </fieldset>
        <Button type="submit" variant={variant} disabled={resend.isPending}>
          {resend.isPending ? "Sending…" : "Send a new link"}
        </Button>
      </form>
    </FormProvider>
  )
}
