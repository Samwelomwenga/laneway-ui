"use client"

import { useState } from "react"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SignOutDialog } from "@/components/app-shell/sign-out-dialog"
import { EdgeScreen } from "@/components/edge-screen"
import { Button } from "@/components/ui/button"
import { useCancelDeletion } from "@/hooks/use-auth"
import { formatDateIn } from "@/lib/dates"

type PendingDeletionProps = Readonly<{
  deletionDate: string
  timeZone: string
}>

export function PendingDeletion({ deletionDate, timeZone }: PendingDeletionProps) {
  const cancel = useCancelDeletion()
  const [signingOut, setSigningOut] = useState(false)

  return (
    <>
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
            <Button variant="ghost" onClick={() => setSigningOut(true)}>Sign out</Button>
          </>
        )}
      />
      <SignOutDialog open={signingOut} onOpenChange={setSigningOut} />
    </>
  )
}
