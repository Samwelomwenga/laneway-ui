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

export function ResendVerificationForm() {
  const resend = useResendVerification()
  const form = useForm({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: { email: "" },
  })

  if (resend.isSuccess) {
    return (
      <p role="status" className="max-w-sm text-body text-muted-foreground">
        If that email is waiting to be verified, a fresh link is on its way.
      </p>
    )
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex w-full max-w-sm flex-col gap-3 text-left"
        onSubmit={(event) => {
          void form.handleSubmit(({ email }) => {
            resend.mutate(email, {
              onError: error => form.setError("email", {
                type: "server",
                message: emailErrorCopy(error),
              }),
            })
          })(event)
        }}
      >
        <fieldset disabled={resend.isPending} className="contents">
          <TextField name="email" label="Email" type="email" autoComplete="email" />
        </fieldset>
        <Button type="submit" disabled={resend.isPending}>
          {resend.isPending ? "Sending…" : "Send a new link"}
        </Button>
      </form>
    </FormProvider>
  )
}
