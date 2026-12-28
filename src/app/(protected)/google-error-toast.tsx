"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { HomeSkeleton } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { toastManager } from "@/components/ui/toast"

function copyFor(googleError: string): string {
  switch (googleError) {
    case "cancelled":
      return "You didn't finish with Google, so nothing changed."
    case "tooManyRequests":
      return "Too many tries with Google. Wait a minute, then try again."
    default:
      return "That didn't work with Google, so nothing changed. Try again."
  }
}

type GoogleErrorToastProps = Readonly<{ googleError: string, next: string }>

export function GoogleErrorToast({ googleError, next }: GoogleErrorToastProps) {
  const router = useRouter()

  useEffect(() => {
    toastManager.add({
      title: copyFor(googleError),
      type: "error",
    })
    router.replace(next)
  }, [googleError, next, router])

  return <HomeSkeleton />
}
