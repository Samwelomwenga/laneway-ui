import { Suspense } from "react"
import { SettingsLoading, WorkspaceSettingsRoute } from "@/app/(protected)/w/[workspaceId]/settings/settings-route"
import { SidebarInset } from "@/components/ui/sidebar"

export default function WorkspaceSettingsLayout({ children }: LayoutProps<"/w/[workspaceId]/settings">) {
  return (
    <SidebarInset>
      <Suspense fallback={<SettingsLoading />}>
        <WorkspaceSettingsRoute>{children}</WorkspaceSettingsRoute>
      </Suspense>
    </SidebarInset>
  )
}
