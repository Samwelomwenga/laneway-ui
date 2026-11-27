"use client"

import { useEffect, useState } from "react"
import { SignInNoticeView } from "@/app/(public)/sign-in/sign-in-notice-view"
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
 * Mount inside `ClientOnly`. It reads and deletes what the last page left in session storage, so a
 * reload shows no notice, and tells other tabs this browser has no session, with the notice's reason.
 */
export function StoredSignInNotice({ sessionEnded }: Readonly<{ sessionEnded: boolean }>) {
  const [stored] = useState(takeStored)
  const notice = signInNotice({ sessionEnded, ...stored })
  const reason = notice?.reason ?? "signed-out"

  useEffect(() => {
    postAuthMessage({ type: "signed-out", reason })
  }, [reason])

  return notice && <SignInNoticeView notice={notice} />
}
