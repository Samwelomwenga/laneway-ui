import type { Metadata } from "next"
import { Suspense } from "react"
import { InvitesPane } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "Invites · Workspace settings · Laneway",
}

export default function InvitesPage() {
  return (
    <Suspense>
      <InvitesPane />
    </Suspense>
  )
}
