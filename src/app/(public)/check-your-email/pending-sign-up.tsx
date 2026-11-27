"use client"

import { useActionState, useState } from "react"
import { ResendForm } from "@/components/auth/resend-form"
import { ClientOnly } from "@/components/client-only"
import { pendingSignUpEmail } from "@/lib/auth/pending-sign-up"
import { resendVerification } from "@/lib/auth/resend-verification"

function SentLine({ email }: Readonly<{ email: string | null }>) {
  return (
    <p className="mt-2 text-body text-pretty text-muted-foreground">
      If
      {" "}
      {email === null
        ? "that email"
        : <strong className="font-semibold text-foreground">{email}</strong>}
      {" "}
      is new to Laneway, we sent it a link to finish signing up.
    </p>
  )
}

export function PendingSignUp() {
  return (
    <ClientOnly fallback={<SentLine email={null} />}>
      <StoredPendingSignUp />
    </ClientOnly>
  )
}

function StoredPendingSignUp() {
  const [email] = useState(pendingSignUpEmail)
  const [state, action, pending] = useActionState(resendVerification, { status: "idle" })
  return (
    <>
      <SentLine email={email} />
      {email !== null && <ResendForm email={email} state={state} action={action} pending={pending} className="mt-section-gap" />}
    </>
  )
}
