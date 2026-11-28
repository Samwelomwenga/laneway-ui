"use client"

import type { FieldErrors } from "react-hook-form"
import type { SignUpState } from "@/app/(public)/sign-up/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { startTransition, useActionState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { signUp } from "@/app/(public)/sign-up/actions"
import { isUsername, normalizeUsername, USERNAME_COPY } from "@/app/(public)/sign-up/username-copy"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { PasswordField } from "@/components/auth/password-field"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { accountFreeCopy } from "@/lib/auth/error-copy"
import { emailField, newPasswordField } from "@/lib/auth/form-fields"
import { formDataOf, serverFieldErrors } from "@/lib/auth/form-values"
import { rememberPendingSignUp } from "@/lib/auth/pending-sign-up"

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

type SignUpFormState = SignUpState & Readonly<{ fieldErrors?: FieldErrors<SignUpValues> }>

const IDLE: SignUpFormState = { status: "idle", attempt: 0 }

export function SignUpForm() {
  const router = useRouter()
  const [state, run, pending] = useActionState(async (previous: SignUpFormState, data: FormData): Promise<SignUpFormState> => {
    const next = await signUp(previous, data)
    switch (next.status) {
      case "sent":
        rememberPendingSignUp(next.email)
        router.push("/check-your-email")
        return next
      case "rejected":
        return {
          ...next,
          fieldErrors: serverFieldErrors<SignUpValues>(next.errors),
        }
      case "idle":
      case "failed":
      case "tooManyRequests":
        return next
    }
  }, IDLE)

  const form = useForm({
    resolver: zodResolver(SIGN_UP_FIELDS),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email: "",
      password: "",
    },
    errors: state.fieldErrors,
  })

  const busy = pending || state.status === "sent"

  return (
    <>
      <SignUpResult state={state} />
      <FormProvider {...form}>
        <form
          noValidate
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              startTransition(() => run(formDataOf({
                ...values,
                language: navigator.language,
                timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
              })))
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

function SignUpResult({ state }: Readonly<{ state: SignUpState }>) {
  switch (state.status) {
    case "tooManyRequests":
      return <TooManyRequestsNotice seconds={state.retryAfterSeconds} attempt={state.attempt} />
    case "failed":
      return <FailedNotice />
    case "rejected":
      return state.formError === undefined
        ? null
        : <FailedNotice />
    case "idle":
    case "sent":
      return null
  }
}
