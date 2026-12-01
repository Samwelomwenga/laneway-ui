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
 * `onServer` in the server render and during hydration, then what `read` returns. `read` runs during
 * render. React may throw a render away and run it again, so `read` must not remove what it reads.
 */
export function useBrowserValue<T>(read: () => T, onServer: T): T {
  const [snapshot] = useState(() => readOnce(read))
  return useSyncExternalStore(subscribeToNothing, snapshot, () => onServer)
}
