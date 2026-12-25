"use client"

import type { StillExpression } from "@/components/mascot"
import Link from "next/link"
import { useEffect } from "react"
import { Mascot } from "@/components/mascot"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { focusOnMount } from "@/lib/utils"

type EdgeScreenProps = Readonly<{
  expression: StillExpression
  title: string
  description: string
  action: React.ReactNode
  focusTitle?: boolean
}>

export function EdgeScreen({ expression, title, description, action, focusTitle = false }: EdgeScreenProps) {
  return (
    <main className="@container flex min-h-svh flex-col">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Mascot expression={expression} size="hero" />
          </EmptyMedia>
          <EmptyTitle
            level={1}
            ref={focusTitle
              ? focusOnMount
              : undefined}
            tabIndex={focusTitle
              ? -1
              : undefined}
            className="outline-none"
          >
            {title}
          </EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>{action}</EmptyContent>
      </Empty>
    </main>
  )
}

export function NotFoundScreen() {
  return (
    <EdgeScreen
      expression="puzzled"
      title="We can't find that page"
      description="The link may be wrong, or you may not have access to it. If someone sent it to you, ask them to check it."
      action={<Button nativeButton={false} render={<Link href="/" />}>Go to your boards</Button>}
    />
  )
}

export function SignedOutScreen() {
  return (
    <EdgeScreen
      expression="inviting"
      title="You're signed out"
      description="Your other devices stay signed in. Sign in again to get back to your boards."
      action={<Button nativeButton={false} render={<Link href="/sign-in" />}>Sign in</Button>}
    />
  )
}

export function LeftScreen() {
  return (
    <EdgeScreen
      expression="neutral"
      title="You've left Laneway"
      description="We deleted you, your accounts, and every session. Cards and comments you wrote stay on their boards under your name."
      action={<Button nativeButton={false} render={<Link href="/sign-in" />}>Back to the start</Button>}
    />
  )
}

export function ErrorScreen({ onRetry }: Readonly<{ onRetry: () => void }>) {
  return (
    <EdgeScreen
      expression="apologetic"
      title="Something went wrong"
      description="This page didn't load. Try again, and if it still won't load, come back in a little while."
      action={<Button onClick={onRetry}>Try again</Button>}
    />
  )
}

export function OfflineScreen({ onRetry }: Readonly<{ onRetry: () => void }>) {
  useEffect(() => {
    addEventListener("online", onRetry)
    return () => removeEventListener("online", onRetry)
  }, [onRetry])

  return (
    <EdgeScreen
      expression="waiting"
      title="You're offline"
      description="This page needs a connection to load. It will load on its own once you're back online."
      action={<Button onClick={onRetry}>Try again</Button>}
    />
  )
}
