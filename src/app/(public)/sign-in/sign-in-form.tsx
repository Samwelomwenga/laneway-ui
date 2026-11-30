"use client"

import type { SignInState } from "@/app/(public)/sign-in/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { startTransition, useActionState, useEffect } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { signIn } from "@/app/(public)/sign-in/actions"
import { SignInNotice } from "@/app/(public)/sign-in/sign-in-notice"
import { FooterLink } from "@/components/auth/footer-link"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { Notice } from "@/components/auth/notice"
import { PasswordField } from "@/components/auth/password-field"
import { ResendVerificationButton } from "@/components/auth/resend-verification-button"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { postAuthMessage, subscribeToAuthMessages } from "@/lib/auth/broadcast"
import { copyForError, signInBlockHint } from "@/lib/auth/error-copy"
import { emailField } from "@/lib/auth/form-fields"
import { formDataOf } from "@/lib/auth/form-values"

const SIGN_IN_FIELDS = z.object({
  email: emailField,
  password: z.string().min(1, { error: "Enter your password." }),
})

const IDLE: SignInState = { status: "idle", email: "", attempt: 0 }

type SignInFormProps = Readonly<{
  returnTo: string
  sessionEnded: boolean
}>

export function SignInForm({ returnTo, sessionEnded }: SignInFormProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [nativeState, nativeAction] = useActionState(signIn, IDLE)
  const [state, run, pending] = useActionState(async (previous: SignInState, data: FormData) => {
    const next = await signIn(previous, data)
    if (next.status === "signedIn") {
      queryClient.clear()
      postAuthMessage({ type: "signed-in" })
      router.replace(next.returnTo)
    }
    return next
  }, nativeState)

  const form = useForm({
    resolver: zodResolver(SIGN_IN_FIELDS),
    defaultValues: {
      email: nativeState.status === "signedIn"
        ? ""
        : nativeState.email,
      password: "",
    },
  })

  useEffect(() => subscribeToAuthMessages((message) => {
    if (message.type === "signed-in") {
      location.reload()
    }
  }), [])

  const busy = pending || state.status === "signedIn"

  return (
    <>
      <SignInNotice sessionEnded={sessionEnded} />
      <SignInResult state={state} />
      <FormProvider {...form}>
        <form
          noValidate
          action={nativeAction}
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              startTransition(() => run(formDataOf({ ...values, returnTo, navigation: "client" })))
            })(event)
          }}
        >
          {/* Not `signIn.bind(null, returnTo)`: on Next 16.4 a bound action never finishes the page after a failed native post. */}
          <Input type="hidden" name="returnTo" value={returnTo} />
          <FieldGroup>
            <TextField name="email" label="Email" type="email" autoComplete="email" />
            <PasswordField
              name="password"
              label="Password"
              autoComplete="current-password"
              labelAction={<FooterLink href="/forgot-password">Forgot password?</FooterLink>}
            />
            <Button type="submit" className="w-full" disabled={busy}>
              {busy
                ? "One moment…"
                : "Sign in"}
            </Button>
          </FieldGroup>
        </form>
      </FormProvider>
    </>
  )
}

function SignInResult({ state }: Readonly<{ state: SignInState }>) {
  switch (state.status) {
    case "incorrect":
      return (
        <Notice tone="error" className="mt-section-gap">
          {copyForError({ field: null, code: "invalidCredentials" })}
          <span className="mt-1.5 block text-meta text-muted-foreground">
            {signInBlockHint.text}
            {" "}
            <FooterLink href={signInBlockHint.link.href}>{signInBlockHint.link.text}</FooterLink>
          </span>
        </Notice>
      )
    case "unverified":
      return (
        <Notice className="mt-section-gap">
          Confirm your email first. Open the link we sent to
          {" "}
          <strong className="font-semibold">{state.email}</strong>
          {" "}
          when you signed up.
          <ResendVerificationButton key={state.email} email={state.email} className="mt-2" />
        </Notice>
      )
    case "tooManyRequests":
      return <TooManyRequestsNotice seconds={state.retryAfterSeconds} attempt={state.attempt} />
    case "failed":
      return <FailedNotice />
    case "idle":
    case "signedIn":
      return null
  }
}
