import type { ReactNode } from "react"
import { SplitEdge } from "@/components/split-edge"

export function InviteEdge({ children }: Readonly<{ children: ReactNode }>) {
  return <SplitEdge eyebrow="You're invited" headline="Someone invited you to Laneway.">{children}</SplitEdge>
}
