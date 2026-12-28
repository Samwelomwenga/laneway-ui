"use client"

import type { SignInNoticeCopy } from "@/types/auth"
import { useEffect } from "react"
import { Notice } from "@/components/auth/notice"
import { useBrowserValue } from "@/hooks/use-browser-value"
import { forgetKick, postAuthMessage, readKick } from "@/lib/auth/broadcast"
import { forgetGoogleStart } from "@/lib/auth/google-start"
import { signInNotice } from "@/lib/auth/sign-in-notice"

function useStoredNoticeForgottenAfterCommit(): SignInNoticeCopy | null {
  const kick = useBrowserValue(readKick, undefined)
  const notice = signInNotice(kick ?? null)
  const read = kick !== undefined
  const reason = notice?.reason ?? "signed-out"

  useEffect(() => {
    if (read) {
      forgetKick()
      forgetGoogleStart()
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
    </Notice>
  )
}
