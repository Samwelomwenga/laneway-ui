"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { cachedUserId } from "@/hooks/use-profile"
import { subscribeToAuthMessages } from "@/lib/auth/broadcast"
import { endBrowserSession } from "@/lib/auth/browser-state"
import { recordLostChanges } from "@/lib/auth/lost-changes"
import { currentPath, sessionStarted } from "@/lib/auth/session-ended"
import { openTermsGate } from "@/lib/auth/terms-gate"
import { unsavedNames } from "@/lib/auth/unsaved"

export function SessionWatch() {
  const router = useRouter()
  const queryClient = useQueryClient()

  useEffect(() => {
    sessionStarted()
    openTermsGate()
  }, [])

  useEffect(() => subscribeToAuthMessages((message) => {
    if (message.type === "signed-in") {
      location.reload()
      return
    }
    const ownerId = cachedUserId(queryClient)
    endBrowserSession(message.reason)
    queryClient.clear()
    recordLostChanges(ownerId, unsavedNames(), currentPath(), router)
  }), [router, queryClient])

  return null
}
