"use client"

import { useState } from "react"
import { DownloadData, useDownloadDisclosure } from "@/app/(protected)/settings/download-data"
import { SignInBlockBanner, SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SignOutDialog } from "@/components/app-shell/sign-out-dialog"
import { EdgeScreen } from "@/components/edge-screen"
import { Button } from "@/components/ui/button"
import { useCancelDeletion } from "@/hooks/use-auth"
import { useGoogleConfirmation } from "@/hooks/use-google-confirmation"
import { formatDateIn } from "@/lib/dates"

type PendingDeletionProps = Readonly<{
  deletionDate: string
  timeZone: string
}>

export function PendingDeletion({ deletionDate, timeZone }: PendingDeletionProps) {
  const cancel = useCancelDeletion()
  const confirmation = useGoogleConfirmation("PendingDeletion", "export")
  const download = useDownloadDisclosure(confirmation)
  const [signingOut, setSigningOut] = useState(false)

  return (
    <SignInBlockProvider>
      <SignInBlockBanner />
      <EdgeScreen
        focusTitle
        expression="waiting"
        title={`Your account will be deleted on ${formatDateIn(deletionDate, timeZone)}`}
        description="Cancel to keep your account. Nothing has been erased yet."
        action={(
          <>
            <ApiErrorNotice state={cancel.error} />
            <Button disabled={cancel.isPending} onClick={() => cancel.mutate()}>
              {cancel.isPending ? "One moment…" : "Cancel deletion"}
            </Button>
            {!download.open && (
              <Button variant="secondary" ref={download.returnFocusRef} onClick={download.show}>Download your data</Button>
            )}
            <Button variant="ghost" onClick={() => setSigningOut(true)}>Sign out</Button>
            {download.open && <DownloadData confirmation={confirmation} onClose={download.close} />}
          </>
        )}
      />
      <SignOutDialog open={signingOut} onOpenChange={setSigningOut} />
    </SignInBlockProvider>
  )
}
