"use client"

import { useEffect, useState } from "react"

/**
 * Seconds left of `seconds`, ticking down once a second. A new `restartKey`, like a form attempt
 * count, starts over from `seconds` even when the value is the same as last time.
 */
export function useCountdown(seconds: number, restartKey: unknown): number {
  const [tick, setTick] = useState({ restartKey, left: seconds })
  if (tick.restartKey !== restartKey) {
    setTick({ restartKey, left: seconds })
  }

  useEffect(() => {
    if (tick.left <= 0) {
      return
    }
    const timer = setTimeout(() => setTick(current => ({ ...current, left: current.left - 1 })), 1000)
    return () => clearTimeout(timer)
  }, [tick])

  return tick.restartKey === restartKey
    ? tick.left
    : seconds
}
