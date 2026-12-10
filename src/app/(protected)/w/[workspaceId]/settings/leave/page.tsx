import type { Metadata } from "next"
import { Suspense } from "react"
import { LeavePane } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "Leave workspace · Workspace settings · Laneway",
}

export default function LeavePage() {
  return (
    <Suspense>
      <LeavePane />
    </Suspense>
  )
}
