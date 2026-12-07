import { Suspense } from "react"
import { Home } from "@/app/(protected)/w/[workspaceId]/home"
import { HomeSkeleton } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { SidebarInset } from "@/components/ui/sidebar"

export default function WorkspaceHomePage() {
  return (
    <SidebarInset className="overflow-y-auto">
      <Suspense fallback={<HomeSkeleton />}>
        <Home />
      </Suspense>
    </SidebarInset>
  )
}
