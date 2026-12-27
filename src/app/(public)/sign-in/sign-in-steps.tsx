"use client"

import { useEffect } from "react"
import { SignInForm } from "@/app/(public)/sign-in/sign-in-form"
import { GoogleOrEmail } from "@/components/auth/google-or-email"
import { subscribeToAuthMessages } from "@/lib/auth/broadcast"

export function SignInSteps({ returnTo }: Readonly<{ returnTo: string }>) {
  useEffect(() => subscribeToAuthMessages((message) => {
    if (message.type === "signed-in") {
      location.reload()
    }
  }), [])

  return (
    <GoogleOrEmail returnTo={returnTo}>
      {email => <SignInForm email={email} returnTo={returnTo} />}
    </GoogleOrEmail>
  )
}
