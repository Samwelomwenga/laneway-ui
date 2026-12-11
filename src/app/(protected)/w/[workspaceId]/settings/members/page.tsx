import type { Metadata } from "next"
import { Suspense } from "react"
import { MembersPane } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "Members · Workspace settings · Laneway",
}

export default function MembersPage() {
  return (
    <Suspense>
      <MembersPane />
    </Suspense>
  )
}
