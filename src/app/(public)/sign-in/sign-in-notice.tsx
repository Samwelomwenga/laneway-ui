"use client"

import type { SignInNoticeCopy } from "@/lib/auth/sign-in-notice"
import { useEffect } from "react"
import { Notice } from "@/components/auth/notice"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { forgetKick, postAuthMessage, readKick } from "@/lib/auth/broadcast"
import { forgetLostChanges, readLostChanges } from "@/lib/auth/lost-changes"
import { signInNotice } from "@/lib/auth/sign-in-notice"

function readStored() {
  return {
    kicked: readKick(),
    lost: readLostChanges(),
  }
}

function useStoredNoticeForgottenAfterCommit(): SignInNoticeCopy | null {
  const stored = useBrowserValue(readStored, null)
  const notice = signInNotice({
    kicked: stored?.kicked ?? null,
    lost: stored?.lost ?? [],
  })
  const read = stored !== null
  const reason = notice?.reason ?? "signed-out"

  useEffect(() => {
    if (read) {
      forgetKick()
      forgetLostChanges()
      postAuthMessage({ type: "signed-out", reason })
    }
  }, [read, reason])

  return notice
}

export function SignInNotice() {
  const notice = useStoredNoticeForgottenAfterCommit()
  if (notice === null) {
    return null
  }
  return (
    <Notice className="mt-section-gap">
      <p className="text-card-title">{notice.title}</p>
      <p className="mt-1 text-muted-foreground">{notice.body}</p>
      {notice.lost && (
        <div className="mt-3">
          <p>{notice.lost.heading}</p>
          <ul className="mt-1 list-disc ps-5 text-muted-foreground">
            {notice.lost.descriptions.map(description => <li key={description}>{description}</li>)}
          </ul>
        </div>
      )}
    </Notice>
  )
}
