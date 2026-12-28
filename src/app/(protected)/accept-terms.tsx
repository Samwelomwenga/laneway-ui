"use client"

import type { CalendarDay } from "@/lib/card-fields"
import { useState } from "react"
import { DownloadData, useDownloadDisclosure } from "@/app/(protected)/settings/download-data"
import { LeavePane } from "@/app/(protected)/settings/panes"
import { SignInBlockBanner, SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SignOutDialog } from "@/components/app-shell/sign-out-dialog"
import { ConfirmCheckbox } from "@/components/auth/confirm-checkbox"
import { AcceptTermsText } from "@/components/legal/accept-terms-text"
import { Button } from "@/components/ui/button"
import { useGoogleConfirmation } from "@/hooks/use-google-confirmation"
import { useAcceptTerms } from "@/hooks/use-terms"
import { isStaleTerms } from "@/lib/api/errors"
import { TERMS } from "@/lib/legal/terms"
import { TERMS_VERSION } from "@/lib/legal/versions"
import { focusOnMount } from "@/lib/utils"

type AcceptTermsProps = Readonly<{
  currentVersion: CalendarDay
  acceptedVersion: CalendarDay | null
}>

export function AcceptTerms({ currentVersion, acceptedVersion }: AcceptTermsProps) {
  return (
    <main className="min-h-svh bg-secondary">
      <div className="mx-auto flex max-w-180 flex-col px-4 py-10">
        <p className="text-title">Laneway</p>
        <h1 ref={focusOnMount} tabIndex={-1} className="mt-6 text-display text-balance outline-none">The terms changed</h1>
        {currentVersion === TERMS_VERSION
          ? <AcceptForm acceptedVersion={acceptedVersion} />
          : <ReloadForNewTerms />}
        <WaysOut />
      </div>
    </main>
  )
}

function ReloadForNewTerms() {
  return (
    <>
      <p className="mt-2 max-w-[68ch] text-body text-muted-foreground">
        This page is older than the new terms. Reload to read them. If you still see this, try again in a few minutes.
      </p>
      <Button className="mt-form-gap self-start" onClick={() => location.reload()}>Reload</Button>
    </>
  )
}

function AcceptForm({ acceptedVersion }: Pick<AcceptTermsProps, "acceptedVersion">) {
  const accept = useAcceptTerms()
  const [agreed, setAgreed] = useState(false)
  const stale = isStaleTerms(accept.error)
  const busy = accept.isPending || accept.isSuccess || stale

  return (
    <>
      <AcceptTermsText terms={TERMS} acceptedVersion={acceptedVersion} />
      <div className="mt-form-gap flex flex-col gap-form-gap">
        {!stale && <ApiErrorNotice state={accept.error} />}
        <ConfirmCheckbox id="new-terms-accepted" checked={agreed} onCheckedChange={setAgreed}>
          I agree to the new Terms of Service
        </ConfirmCheckbox>
        <Button
          className="self-start"
          disabled={busy || !agreed}
          onClick={() => accept.mutate(TERMS_VERSION, {
            onError: (error) => {
              if (isStaleTerms(error)) {
                location.reload()
              }
            },
          })}
        >
          {busy
            ? "One moment…"
            : "Continue to Laneway"}
        </Button>
      </div>
    </>
  )
}

function WaysOut() {
  const leaveConfirmation = useGoogleConfirmation("AcceptTerms", "leave")
  const exportConfirmation = useGoogleConfirmation("AcceptTerms", "export")
  const [toggledLeaving, setToggledLeaving] = useState<boolean | null>(null)
  const leaving = toggledLeaving ?? leaveConfirmation.cameBack
  const download = useDownloadDisclosure(exportConfirmation)
  const [signingOut, setSigningOut] = useState(false)
  return (
    <div className="mt-section-gap border-t pt-4">
      <p className="text-body text-muted-foreground">Not ready to accept? Your account stays as it is, and you can still:</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        {!download.open && (
          <li>
            <Button variant="link" size="inline" ref={download.returnFocusRef} onClick={download.show}>Download your data</Button>
          </li>
        )}
        <li>
          <Button variant="link" size="inline" aria-expanded={leaving} aria-controls="leave-laneway" onClick={() => setToggledLeaving(!leaving)}>
            Leave Laneway
          </Button>
        </li>
        <li><Button variant="link" size="inline" onClick={() => setSigningOut(true)}>Sign out</Button></li>
      </ul>
      <SignInBlockProvider>
        <SignInBlockBanner />
        {download.open && (
          <div className="mt-section-gap">
            <DownloadData confirmation={exportConfirmation} onClose={download.close} />
          </div>
        )}
        {leaving && (
          <section id="leave-laneway" aria-label="Leave Laneway" className="mt-section-gap">
            <LeavePane confirmation={leaveConfirmation} />
          </section>
        )}
      </SignInBlockProvider>
      <SignOutDialog open={signingOut} onOpenChange={setSigningOut} />
    </div>
  )
}
