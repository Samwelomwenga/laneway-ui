"use client"

import type { SignInFailure } from "@/app/(public)/sign-in/sign-in-failure"
import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { signInFailure } from "@/app/(public)/sign-in/sign-in-failure"
import { FooterLink } from "@/components/auth/footer-link"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { Notice } from "@/components/auth/notice"
import { PasswordField } from "@/components/auth/password-field"
import { ResendVerificationButton } from "@/components/auth/resend-verification-button"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useSignIn } from "@/hooks/use-auth"
import { subscribeToAuthMessages } from "@/lib/auth/broadcast"
import { copyForError, signInBlockHint } from "@/lib/auth/error-copy"
import { emailField } from "@/lib/auth/form-fields"

const SIGN_IN_FIELDS = z.object({
  email: emailField,
  password: z.string().min(1, { error: "Enter your password." }),
})

export function SignInForm({ returnTo }: Readonly<{ returnTo: string }>) {
  const signIn = useSignIn(returnTo)
  const form = useForm({
    resolver: zodResolver(SIGN_IN_FIELDS),
    defaultValues: { email: "", password: "" },
  })

  useEffect(() => subscribeToAuthMessages((message) => {
    if (message.type === "signed-in") {
      location.reload()
    }
  }), [])

  const busy = signIn.isPending || signIn.isSuccess

  return (
    <>
      {signIn.error !== null && (
        <SignInResult
          failure={signInFailure(signIn.error)}
          email={signIn.variables?.email ?? ""}
          submittedAt={signIn.submittedAt}
        />
      )}
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit(values => signIn.mutate(values))(event)
          }}
        >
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

type SignInResultProps = Readonly<{
  failure: SignInFailure
  email: string
  submittedAt: number
}>

function SignInResult({ failure, email, submittedAt }: SignInResultProps) {
  switch (failure.status) {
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
          <strong className="font-semibold">{email}</strong>
          {" "}
          when you signed up.
          <ResendVerificationButton key={email} email={email} className="mt-2" />
        </Notice>
      )
    case "tooManyRequests":
      return <TooManyRequestsNotice seconds={failure.retryAfterSeconds} submittedAt={submittedAt} />
    case "failed":
      return <FailedNotice />
  }
}
