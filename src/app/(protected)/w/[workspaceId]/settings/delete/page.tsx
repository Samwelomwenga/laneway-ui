import type { Metadata } from "next"
import { Suspense } from "react"
import { DeletePane } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "Delete workspace · Workspace settings · Laneway",
}

export default function DeletePage() {
  return (
    <Suspense>
      <DeletePane />
    </Suspense>
  )
}
