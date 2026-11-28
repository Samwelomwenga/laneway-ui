"use client"

import { useEffect } from "react"
import { Notice } from "@/components/auth/notice"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { postAuthMessage, takeKick } from "@/lib/auth/broadcast"
import { takeLostChanges } from "@/lib/auth/lost-changes"
import { signInNotice } from "@/lib/auth/sign-in-notice"

function takeStored() {
  return {
    kicked: takeKick(),
    lost: takeLostChanges(),
  }
}

/**
 * Takes what the last page left in session storage, so a reload shows no notice, and tells other
 * tabs this browser has no session, with the notice's reason.
 */
export function SignInNotice({ sessionEnded }: Readonly<{ sessionEnded: boolean }>) {
  const stored = useBrowserValue(takeStored, null)
  const notice = signInNotice({
    sessionEnded,
    kicked: stored?.kicked ?? null,
    lost: stored?.lost ?? [],
  })
  const read = stored !== null
  const reason = notice?.reason ?? "signed-out"

  useEffect(() => {
    if (read) {
      postAuthMessage({ type: "signed-out", reason })
    }
  }, [read, reason])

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
