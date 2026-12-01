"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { rememberKick, subscribeToAuthMessages } from "@/lib/auth/broadcast"
import { recordLostChanges } from "@/lib/auth/lost-changes"
import { currentPath, sessionStarted } from "@/lib/auth/session-ended"
import { unsavedNames } from "@/lib/auth/unsaved"

export function SessionWatch() {
  const router = useRouter()
  const queryClient = useQueryClient()

  useEffect(() => {
    sessionStarted()
  }, [])

  useEffect(() => subscribeToAuthMessages((message) => {
    if (message.type === "signed-in") {
      location.reload()
      return
    }
    queryClient.clear()
    rememberKick(message.reason)
    recordLostChanges(unsavedNames(), currentPath(), router)
  }), [router, queryClient])

  return null
}
