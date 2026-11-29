"use client"

import { ResendVerificationButton } from "@/components/auth/resend-verification-button"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { pendingSignUpEmail } from "@/lib/auth/pending-sign-up"

export function PendingSignUp() {
  const email = useBrowserValue(pendingSignUpEmail, null)
  return (
    <>
      <p className="mt-2 text-body text-pretty text-muted-foreground">
        If
        {" "}
        {email === null
          ? "that email"
          : <strong className="font-semibold text-foreground">{email}</strong>}
        {" "}
        is new to Laneway, we sent it a link to finish signing up.
      </p>
      {email !== null && <ResendVerificationButton email={email} className="mt-section-gap" />}
    </>
  )
}
