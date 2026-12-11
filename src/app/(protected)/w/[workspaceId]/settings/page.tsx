import type { Metadata } from "next"
import { Suspense } from "react"
import { RedirectDesktopToGeneral } from "@/app/(protected)/w/[workspaceId]/settings/panes"

export const metadata: Metadata = {
  title: "Workspace settings · Laneway",
}

export default function WorkspaceSettingsPage() {
  return (
    <Suspense>
      <RedirectDesktopToGeneral />
    </Suspense>
  )
}
