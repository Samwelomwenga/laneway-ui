"use client"

import type { SignUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { signUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { isUsername, normalizeUsername, USERNAME_COPY } from "@/app/(public)/sign-up/username-copy"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { PasswordField } from "@/components/auth/password-field"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useSignUp } from "@/hooks/use-auth"
import { accountFreeCopy } from "@/lib/auth/error-copy"
import { emailField, newPasswordField } from "@/lib/auth/form-fields"

const SIGN_UP_FIELDS = z.object({
  firstName: z.string().trim().min(1, { error: "Enter your first name." }),
  lastName: z.string().trim().min(1, { error: "Enter your last name." }),
  username: z
    .string()
    .min(1, { error: USERNAME_COPY.empty })
    .refine(value => isUsername(normalizeUsername(value)), { error: USERNAME_COPY.format }),
  email: emailField,
  password: newPasswordField,
})

export type SignUpValues = z.infer<typeof SIGN_UP_FIELDS>

export function SignUpForm() {
  const signUp = useSignUp()
  const form = useForm({
    resolver: zodResolver(SIGN_UP_FIELDS),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email: "",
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
