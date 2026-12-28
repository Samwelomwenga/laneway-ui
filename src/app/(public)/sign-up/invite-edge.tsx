import type { ReactNode } from "react"
import { SplitEdge } from "@/components/split-edge"

export function InviteEdge({ children }: Readonly<{ children: ReactNode }>) {
  return <SplitEdge eyebrow="You're invited" headline="Someone saved you a spot on a board.">{children}</SplitEdge>
}
