import type { ReactNode } from "react"
import { SplitEdge } from "@/components/split-edge"

export function DeleteAccountEdge({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SplitEdge eyebrow="Delete your account" headline="You don't need to sign in to leave Laneway.">
      {children}
    </SplitEdge>
  )
}
