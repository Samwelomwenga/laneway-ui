"use client"

import { SignUpForm } from "@/app/(public)/sign-up/sign-up-form"
import { Notice } from "@/components/auth/notice"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { fragmentParam } from "@/lib/url-fragment"

function invitedEmail(): string {
  return fragmentParam("email") ?? ""
}

export function InvitedSignUp() {
  const email = useBrowserValue(invitedEmail, "")
  return (
    <>
      {email !== "" && <Notice className="mt-section-gap">Sign up with this email to join the boards you were invited to.</Notice>}
      <SignUpForm key={email} email={email} />
    </>
  )
}
