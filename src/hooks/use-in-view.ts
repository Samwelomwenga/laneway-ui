"use client"

import { useEffect, useEffectEvent, useRef } from "react"

const LOOKAHEAD = "200px"

/**
 * Calls `onEnter` when the element scrolls near view. The observer starts over each time
 * `enabled` turns true, so an element still in view after a page loads fires again.
 */
export function useInView<T extends Element>(onEnter: () => void, enabled: boolean) {
  const ref = useRef<T>(null)
  const enter = useEffectEvent(onEnter)

  useEffect(() => {
    const element = ref.current
    if (element === null || !enabled) {
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting === true) {
        enter()
      }
    }, { rootMargin: LOOKAHEAD })
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled])

  return ref
}
