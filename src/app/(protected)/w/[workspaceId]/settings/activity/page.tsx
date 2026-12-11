import type { Metadata } from "next"
import { Suspense } from "react"
import { ActivityPane } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "Activity · Workspace settings · Laneway",
}

export default function ActivityPage() {
  return (
    <Suspense>
      <ActivityPane />
    </Suspense>
  )
}
