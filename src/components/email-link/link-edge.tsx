import type { ReactNode } from "react"
import type { LinkPhase } from "@/components/email-link/use-link-form"
import { MISSING } from "@/components/email-link/link-copy"
import { Mascot } from "@/components/mascot"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

type LinkEdgeProps = Readonly<{
  phase: LinkPhase
  focus: boolean
  title: string
  description: string
  children?: ReactNode
}>

const MASCOT_BY_PHASE = {
  unread: "neutral",
  ready: "neutral",
  working: "waiting",
  done: "pleased",
  missing: "puzzled",
  dead: "puzzled",
  taken: "puzzled",
} as const satisfies Record<LinkPhase, string>

export function LinkEdge({ phase, focus, title, description, children }: LinkEdgeProps) {
  return (
    <main className="@container flex min-h-svh flex-col pb-40">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Mascot expression={MASCOT_BY_PHASE[phase]} size="hero" />
          </EmptyMedia>
          <EmptyTitle
            level={1}
            key={title}
            ref={focus
              ? focusHeading
              : undefined}
            tabIndex={-1}
            className="outline-none"
          >
            {title}
          </EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        {children !== undefined && <EmptyContent>{children}</EmptyContent>}
      </Empty>
    </main>
  )
}

export function MissingLink() {
  return <LinkEdge phase="missing" focus={false} {...MISSING} />
}

function focusHeading(element: HTMLHeadingElement | null) {
  element?.focus()
}
