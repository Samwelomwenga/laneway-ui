"use client"

import { SignUpForm } from "@/app/(public)/sign-up/sign-up-form"
import { GoogleOrEmail } from "@/components/auth/google-or-email"
import { Notice } from "@/components/auth/notice"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { fragmentParam } from "@/lib/url-fragment"

function invitedEmail(): string {
  return fragmentParam("email") ?? ""
}

export function InvitedSignUp() {
  const invited = useBrowserValue(invitedEmail, "")
  return (
    <>
      {invited !== "" && <Notice className="mt-section-gap">Sign up with this email to join the boards you were invited to.</Notice>}
      <GoogleOrEmail key={invited} returnTo="/" defaultEmail={invited}>
        {email => <SignUpForm email={email} />}
      </GoogleOrEmail>
    </>
  )
}
