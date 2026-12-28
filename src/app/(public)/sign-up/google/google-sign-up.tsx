"use client"

import { useState } from "react"
import { AlmostDone } from "@/app/(public)/sign-up/google/almost-done"
import { DifferentAddress } from "@/app/(public)/sign-up/google/different-address"
import { googleSignUpFailure } from "@/app/(public)/sign-up/google/google-sign-up-failure"
import { StartAgain } from "@/app/(public)/sign-up/google/start-again"
import { InviteEdge } from "@/app/(public)/sign-up/invite-edge"
import { SignUpResult } from "@/app/(public)/sign-up/sign-up-result"
import { SplitEdge } from "@/components/split-edge"
import { Button } from "@/components/ui/button"
import { useGoogleSignUpPrefill } from "@/hooks/use-auth"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { forgetInvitedEmail, rememberedInvitedEmail } from "@/lib/auth/invited-email"

export function GoogleSignUp() {
  const prefill = useGoogleSignUpPrefill()
  const rememberedEmail = useBrowserValue(rememberedInvitedEmail, null)
  const [carriedOn, setCarriedOn] = useState(false)
  const invitedEmail = carriedOn
    ? null
    : rememberedEmail

  // laneway-api lowercases both the address it invites and the one Google sends.
  if (prefill.isSuccess && invitedEmail !== null && invitedEmail !== prefill.data.email) {
    return (
      <InviteEdge>
        <DifferentAddress
          invitedEmail={invitedEmail}
          googleEmail={prefill.data.email}
          returnTo={prefill.data.returnTo}
          onCarryOn={() => {
            forgetInvitedEmail()
            setCarriedOn(true)
          }}
        />
      </InviteEdge>
    )
  }
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="One more step and you're in.">
      <FinishSignUp prefill={prefill} isInvited={invitedEmail !== null} />
    </SplitEdge>
  )
}

type FinishSignUpProps = Readonly<{
  prefill: ReturnType<typeof useGoogleSignUpPrefill>
  isInvited: boolean
}>

function FinishSignUp({ prefill, isInvited }: FinishSignUpProps) {
  if (prefill.isSuccess) {
    return <AlmostDone prefill={prefill.data} isInvited={isInvited} />
  }
  if (prefill.isPending) {
    return (
      <>
        <h1 className="text-display text-balance">Almost done</h1>
        <p role="status" className="mt-2 text-body text-muted-foreground">One moment…</p>
      </>
    )
  }
  const failure = googleSignUpFailure(prefill.error)
  if (failure.status === "dead") {
    return <StartAgain reason={failure.reason} returnTo="/" />
  }
  return (
    <>
      <h1 className="text-display text-balance">Almost done</h1>
      <SignUpResult failure={failure} submittedAt={prefill.errorUpdatedAt} />
      <Button className="mt-section-gap w-full" disabled={prefill.isFetching} onClick={() => void prefill.refetch()}>
        Try again
      </Button>
    </>
  )
}
