"use client"

import { Alert02Icon } from "@hugeicons/core-free-icons"
import { createContext, use, useState } from "react"
import { Icon } from "@/components/icon"
import { useCountdown } from "@/hooks/use-countdown"
import { formatRetryAfter } from "@/lib/auth/error-copy"
import { formatClock } from "@/lib/clock"

type SignInBlock = {
  blocked: boolean
  secondsLeft: number
  totalSeconds: number
  report: (retryAfterSeconds: number) => void
}

const SignInBlockContext = createContext<SignInBlock | null>(null)

export function SignInBlockProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [block, setBlock] = useState({ seconds: 0, startedAt: 0 })
  const secondsLeft = useCountdown(block.seconds, block.startedAt)
  const report = (seconds: number) => setBlock({
    seconds,
    startedAt: Date.now(),
  })

  return (
    <SignInBlockContext value={{
      blocked: secondsLeft > 0,
      secondsLeft,
      totalSeconds: block.seconds,
      report,
    }}
    >
      {children}
    </SignInBlockContext>
  )
}

/** Must run inside `SignInBlockProvider`, which the settings layout renders. */
export function useSignInBlock(): SignInBlock {
  const block = use(SignInBlockContext)
  if (block === null) {
    throw new Error("useSignInBlock needs a SignInBlockProvider")
  }
  return block
}

export function SignInBlockBanner() {
  const { blocked, secondsLeft, totalSeconds } = useSignInBlock()
  if (!blocked) {
    return null
  }
  return (
    <div role="alert" className="flex items-start gap-3 bg-destructive/12 px-4 py-3 sm:px-6">
      <Icon icon={Alert02Icon} className="mt-1 shrink-0 text-destructive" />
      <div className="text-body">
        <p className="font-semibold">
          Sign-in block for
          {" "}
          <span aria-hidden className="tabular-nums">{formatClock(secondsLeft)}</span>
          <span className="sr-only">{`about ${formatRetryAfter(totalSeconds)}`}</span>
        </p>
        <p className="text-meta text-pretty">
          Someone entered an incorrect password too many times. Changing your email or password, linking or unlinking Google, downloading your data, and leaving Laneway wait until it ends. Until then nobody can sign in with your password, from any device. Devices already signed in, this one too, keep working.
        </p>
      </div>
    </div>
  )
}
