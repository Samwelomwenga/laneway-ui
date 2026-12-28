"use client"

import { AlmostDone } from "@/app/(public)/sign-up/google/almost-done"
import { googleSignUpFailure } from "@/app/(public)/sign-up/google/google-sign-up-failure"
import { StartAgain } from "@/app/(public)/sign-up/google/start-again"
import { SignUpResult } from "@/app/(public)/sign-up/sign-up-result"
import { Button } from "@/components/ui/button"
import { useGoogleSignUpPrefill } from "@/hooks/use-auth"

export function GoogleSignUp() {
  const prefill = useGoogleSignUpPrefill()
  if (prefill.isSuccess) {
    return <AlmostDone prefill={prefill.data} />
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
