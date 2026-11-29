"use client"

import { useState, useSyncExternalStore } from "react"

function subscribeToNothing(): () => void {
  return () => {}
}

function readOnce<T>(read: () => T): () => T {
  let cached: { value: T } | undefined
  return () => {
    cached ??= {
      value: read(),
    }
    return cached.value
  }
}

/**
 * `onServer` in the server render and during hydration, then what `read` returns. `read` runs once
 * per mount, so it can take a value out of session storage.
 */
export function useBrowserValue<T>(read: () => T, onServer: T): T {
  const [snapshot] = useState(() => readOnce(read))
  return useSyncExternalStore(subscribeToNothing, snapshot, () => onServer)
}
