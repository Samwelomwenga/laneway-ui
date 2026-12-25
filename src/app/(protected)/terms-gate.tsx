"use client"

import { useSyncExternalStore } from "react"
import { AcceptTerms } from "@/app/(protected)/accept-terms"
import { readTermsGate, subscribeToTermsGate } from "@/lib/auth/terms-gate"

export function TermsGate({ children }: Readonly<{ children: React.ReactNode }>) {
  const closed = useSyncExternalStore(subscribeToTermsGate, readTermsGate, () => null)
  if (closed !== null) {
    return <AcceptTerms currentVersion={closed.termsVersion} acceptedVersion={closed.acceptedTermsVersion ?? null} />
  }
  return <>{children}</>
}
