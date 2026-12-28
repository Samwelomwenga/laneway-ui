"use client"

import type { GoogleReturn } from "@/types/auth"
import { DeadUndoLink, OldEmailTaken } from "@/app/(public)/undo-email-change/undo-outcomes"
import { ConfirmWithGoogleButton } from "@/components/auth/google-button"
import { GoogleReturnNotice } from "@/components/auth/google-return-notice"
import { Notice } from "@/components/auth/notice"
import { UNDO_TITLE } from "@/components/email-link/link-copy"
import { LinkEdge } from "@/components/email-link/link-edge"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { useStartGoogleUndo } from "@/hooks/use-auth"
import { linkOutcome } from "@/lib/auth/link-outcome"

const NOTICE_CLASS_NAME = "w-full text-left"

export function UndoWithGoogle({ token, googleReturn }: Readonly<{ token: string, googleReturn: GoogleReturn }>) {
  const start = useStartGoogleUndo()

  if (start.error !== null) {
    const { phase } = linkOutcome(start.error)
    if (phase === "dead") {
      return <DeadUndoLink proof="google" focus />
    }
    if (phase === "taken") {
      return <OldEmailTaken focus />
    }
  }
  return (
    <LinkEdge
      phase={start.isPending
        ? "working"
        : "ready"}
      focus={!start.isIdle}
      title={UNDO_TITLE}
      description="Take your sign-in back. We put this address back and sign everyone out. Google confirms it's you first."
    >
      {start.isIdle && <GoogleReturnNotice googleReturn={googleReturn} purpose="confirm" className={NOTICE_CLASS_NAME} />}
      {start.error !== null && <Notice tone="error" className={NOTICE_CLASS_NAME}>{apiErrorCopy(start.error)}</Notice>}
      <ConfirmWithGoogleButton
        className="w-full"
        isPending={start.isPending}
        onClick={() => start.mutate({ token }, {
          onSuccess: ({ url }) => location.assign(url),
        })}
      />
      <p className="text-meta text-muted-foreground">Undo links work for 7 days.</p>
    </LinkEdge>
  )
}
