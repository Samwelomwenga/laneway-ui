"use client"

import { useSyncExternalStore } from "react"

function subscribeToNothing(): () => void {
  return () => {}
}

/** False in the server render and during hydration, true from then on. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false)
}
