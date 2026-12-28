"use client"

import { useSyncExternalStore } from "react"
import { fragmentParam } from "@/lib/url-fragment"

function subscribeToFragment(onChange: () => void): () => void {
  addEventListener("hashchange", onChange)
  return () => removeEventListener("hashchange", onChange)
}

function notReadOnServer(): null {
  return null
}

/** Reads the live URL on every render, because Next keeps a page the user left mounted and can show it again at another fragment. */
export function useFragmentParam(name: string): string | null {
  return useSyncExternalStore(subscribeToFragment, () => fragmentParam(name), notReadOnServer)
}
