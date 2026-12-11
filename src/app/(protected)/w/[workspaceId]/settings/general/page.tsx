import type { Metadata } from "next"
import { Suspense } from "react"
import { GeneralPane } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "General · Workspace settings · Laneway",
}

export default function GeneralPage() {
  return (
    <Suspense>
      <GeneralPane />
    </Suspense>
  )
}
