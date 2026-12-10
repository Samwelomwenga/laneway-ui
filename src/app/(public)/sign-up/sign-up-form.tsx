"use client"

import type { SignUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { signUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { PasswordField } from "@/components/auth/password-field"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useSignUp } from "@/hooks/use-auth"
import { signUpSchema } from "@/lib/auth-schemas"
import { accountFreeCopy } from "@/lib/auth/error-copy"

export function SignUpForm({ email = "" }: Readonly<{ email?: string }>) {
  const signUp = useSignUp()
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email,
      password: "",
    },
  })

  const busy = signUp.isPending || signUp.isSuccess

  return (
    <>
      {signUp.error !== null && <SignUpResult failure={signUpFailure(signUp.error)} submittedAt={signUp.submittedAt} />}
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              signUp.mutate({
                ...values,
                language: navigator.language,
                timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
              }, {
                onError: (error) => {
                  const failure = signUpFailure(error)
                  if (failure.status !== "rejected") {
                    return
                  }
                  for (const [field, message] of Object.entries(failure.errors)) {
                    form.setError(field as keyof typeof failure.errors, { type: "server", message })
                  }
                },
              })
            })(event)
          }}
        >
          <FieldGroup>
            <div className="grid grid-cols-2 gap-3">
              <TextField name="firstName" label="First name" autoComplete="given-name" maxLength={50} />
              <TextField name="lastName" label="Last name" autoComplete="family-name" maxLength={50} />
            </div>
            <UsernameField />
            <TextField name="email" label="Email" type="email" autoComplete="email" maxLength={255} />
            <PasswordField
              name="password"
              label="Password"
              autoComplete="new-password"
              hint="Use 8 to 128 characters. Leave out your username, your email, and the word laneway."
            />
            <Button type="submit" className="w-full" disabled={busy}>
              {busy
                ? "One moment…"
                : accountFreeCopy.signUp}
            </Button>
          </FieldGroup>
        </form>
      </FormProvider>
    </>
  )
}

function SignUpResult({ failure, submittedAt }: Readonly<{ failure: SignUpFailure, submittedAt: number }>) {
  switch (failure.status) {
    case "tooManyRequests":
      return <TooManyRequestsNotice seconds={failure.retryAfterSeconds} submittedAt={submittedAt} />
    case "failed":
      return <FailedNotice />
    case "rejected":
      return "formError" in failure
        ? <FailedNotice />
        : null
  }
}
