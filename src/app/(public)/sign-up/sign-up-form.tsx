"use client"

import type { SignUpState, SignUpValues } from "@/app/(public)/sign-up/sign-up-state"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useId } from "react"
import { signUp } from "@/app/(public)/sign-up/actions"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { FailedNotice, TooManyRequestsNotice } from "@/components/auth/form-notices"
import { PasswordInput } from "@/components/auth/password-input"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useHydrated } from "@/hooks/use-hydrated"
import { accountFreeCopy, copyForError } from "@/lib/auth/error-copy"
import { rememberPendingSignUp } from "@/lib/auth/pending-sign-up"

const EMPTY: SignUpValues = {
  firstName: "",
  lastName: "",
  username: "",
  email: "",
}

function errorsOn(state: SignUpState, field: string) {
  return state.status === "rejected"
    ? state.errors.filter(error => error.field === field)
    : []
}

function hasUnplacedErrors(state: SignUpState): boolean {
  return state.status === "rejected" && state.errors.some(error => error.field !== "username" && error.field !== "password")
}

export function SignUpForm() {
  const router = useRouter()
  const firstNameId = useId()
  const lastNameId = useId()
  const emailId = useId()
  const passwordId = useId()
  const [state, signUpAction, pending] = useActionState(signUp, { status: "idle", attempt: 0 })
  const hydrated = useHydrated()

  useEffect(() => {
    if (state.status === "sent") {
      rememberPendingSignUp(state.email)
      router.push("/check-your-email")
    }
  }, [state, router])

  const values = "values" in state
    ? state.values
    : EMPTY
  const usernameErrors = errorsOn(state, "username")
  const passwordError = errorsOn(state, "password")[0]
  const busy = pending || state.status === "sent"

  return (
    <>
      {state.status === "tooManyRequests" && <TooManyRequestsNotice seconds={state.retryAfterSeconds} attempt={state.attempt} />}
      {(state.status === "failed" || hasUnplacedErrors(state)) && <FailedNotice />}
      <form action={signUpAction} className="mt-section-gap">
        {hydrated && (
          <>
            <input type="hidden" name="navigation" value="client" />
            <input type="hidden" name="language" value={navigator.language} />
            <input type="hidden" name="timeZone" value={new Intl.DateTimeFormat().resolvedOptions().timeZone} />
          </>
        )}
        <FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor={firstNameId}>First name</FieldLabel>
              <Input id={firstNameId} name="firstName" autoComplete="given-name" required maxLength={50} defaultValue={values.firstName} />
            </Field>
            <Field>
              <FieldLabel htmlFor={lastNameId}>Last name</FieldLabel>
              <Input id={lastNameId} name="lastName" autoComplete="family-name" required maxLength={50} defaultValue={values.lastName} />
            </Field>
          </div>
          <UsernameField
            key={state.status === "rejected"
              ? state.attempt
              : "typing"}
            defaultValue={values.username}
            refused={usernameErrors.length > 0
              ? {
                  username: values.username,
                  taken: usernameErrors.some(error => error.code === "duplicate"),
                }
              : null}
          />
          <Field>
            <FieldLabel htmlFor={emailId}>Email</FieldLabel>
            <Input id={emailId} name="email" type="email" autoComplete="email" required maxLength={255} defaultValue={values.email} />
          </Field>
          <Field>
            <FieldLabel htmlFor={passwordId}>Password</FieldLabel>
            <PasswordInput
              id={passwordId}
              name="password"
              autoComplete="new-password"
              required
              aria-invalid={passwordError !== undefined || undefined}
              aria-describedby={`${passwordId}-hint ${passwordId}-error`}
            />
            <FieldDescription id={`${passwordId}-hint`}>
              Use 8 to 128 characters. Leave out your username, your email, and the word laneway.
            </FieldDescription>
            <FieldError id={`${passwordId}-error`}>{passwordError && copyForError(passwordError)}</FieldError>
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy
              ? "One moment…"
              : accountFreeCopy.signUp}
          </Button>
        </FieldGroup>
      </form>
    </>
  )
}
