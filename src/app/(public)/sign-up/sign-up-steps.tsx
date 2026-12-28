"use client"

import { SignUpForm } from "@/app/(public)/sign-up/sign-up-form"
import { GoogleOrEmail } from "@/components/auth/google-or-email"

export function SignUpSteps() {
  return (
    <GoogleOrEmail returnTo="/">
      {email => <SignUpForm email={email} />}
    </GoogleOrEmail>
  )
}
