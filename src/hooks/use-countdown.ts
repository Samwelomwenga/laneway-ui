"use client"

import { useSyncExternalStore } from "react"

function everySecond(onTick: () => void): () => void {
  const timer = setInterval(onTick, 1000)
  return () => clearInterval(timer)
}

function neverTicks(): () => void {
  return () => {}
}

/**
 * Seconds left of `seconds`, counted from `startedAt`, a `Date.now()` time. It reads the clock on
 * each tick, because a browser slows or stops a page's timers while its tab is hidden or the
 * device sleeps.
 */
export function useCountdown(seconds: number, startedAt: number): number {
  const endsAt = startedAt + seconds * 1000
  return useSyncExternalStore(
    seconds > 0
      ? everySecond
      : neverTicks,
    () => Math.min(seconds, Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))),
    () => seconds,
  )
}
