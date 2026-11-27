"use client"

import type { MascotBoxProps } from "@/components/mascot-still"
import { useSyncExternalStore } from "react"
import { MASCOT_SIZES, MascotStill } from "@/components/mascot-still"
import { cn } from "@/lib/utils"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

function subscribeToReducedMotion(onChange: () => void) {
  const query = matchMedia(REDUCED_MOTION)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

export function WelcomingClip({ size, className }: MascotBoxProps) {
  const boxClassName = cn(MASCOT_SIZES[size].className, className)
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => matchMedia(REDUCED_MOTION).matches,
    () => undefined,
  )

  if (reducedMotion === undefined)
    return <span aria-hidden className={boxClassName} />
  if (reducedMotion)
    return <MascotStill file="cobble-welcoming-end.png" size={size} className={className} />
  return (
    <video aria-hidden autoPlay muted playsInline disablePictureInPicture disableRemotePlayback className={boxClassName}>
      <source src="/mascot/cobble-welcoming.mov" type={"video/mp4; codecs=\"hvc1\""} />
      <source src="/mascot/cobble-welcoming.webm" type="video/webm" />
    </video>
  )
}
