"use client"

import { useSyncExternalStore } from "react"
import { ErrorScreen, OfflineScreen } from "@/components/edge-screen"
import { useBoundaryReport } from "@/hooks/use-boundary-report"

function subscribeToGoingOffline(onChange: () => void) {
  addEventListener("offline", onChange)
  return () => removeEventListener("offline", onChange)
}

export default function RouteError({ error, retry }: Readonly<{ error: unknown, retry: () => void }>) {
  useBoundaryReport(error, "route-boundary")
  const offline = useSyncExternalStore(subscribeToGoingOffline, () => !navigator.onLine, () => false)
  return offline
    ? <OfflineScreen onRetry={retry} />
    : <ErrorScreen onRetry={retry} />
}
