"use client"

import type { SubmitEventHandler } from "react"
import type { LinkToken } from "@/components/email-link/use-link-token"
import { useRouter } from "next/navigation"
import { LinkActions, LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { SIGN_IN } from "@/components/email-link/link-copy"
import { LinkEdge, MissingLink } from "@/components/email-link/link-edge"
import { LinkForm } from "@/components/email-link/link-form"
import { ResendVerificationForm } from "@/components/email-link/resend-verification-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { verifyEmail } from "@/lib/auth/email-link-actions"
import { noFields } from "@/lib/auth/form-fields"

export default function VerifyEmailPage() {
  const token = useLinkToken()
  return <VerifyEmail key={linkTokenKey(token)} token={token} />
}

function VerifyEmail({ token }: Readonly<{ token: LinkToken }>) {
  const router = useRouter()
  const { phase, focus, formError, onSubmit } = useLinkForm({
    token,
    schema: noFields,
    defaultValues: {},
    action: verifyEmail,
    onDone: () => {
      postAuthMessage({ type: "signed-in" })
      router.replace("/")
    },
  })

  switch (phase) {
    case "missing":
      return <MissingLink />
    case "dead":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="This link doesn't work anymore"
          description="It may have expired, been used already, or been replaced by a newer one. If you already verified, sign in. If not, we can send a fresh link."
        >
          <LinkActions>
            <ResendVerificationForm />
            <LinkButtons>
              <LinkButton to={SIGN_IN} variant="secondary" />
            </LinkButtons>
          </LinkActions>
        </LinkEdge>
      )
    case "done":
      return <VerifyForm phase="working" focus={focus} onSubmit={onSubmit} />
    case "unread":
    case "ready":
    case "working":
      return <VerifyForm phase={phase} focus={focus} formError={formError} onSubmit={onSubmit} />
  }
}

function VerifyForm({ phase, focus, formError, onSubmit }: Readonly<{
  phase: "unread" | "ready" | "working"
  focus: boolean
  formError?: string
  onSubmit: SubmitEventHandler<HTMLFormElement>
}>) {
  return (
    <LinkEdge
      phase={phase}
      focus={focus}
      title="One press and you're in"
      description="Verify your email to finish signing up. This signs you in on this device."
    >
      <LinkForm
        phase={phase}
        formError={formError}
        onSubmit={onSubmit}
        button="Verify my email"
        working="Verifying"
        lifetime="Verification links work for 24 hours. Only the newest one works."
      />
    </LinkEdge>
  )
}
