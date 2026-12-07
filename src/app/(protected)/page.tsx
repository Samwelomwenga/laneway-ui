"use client"

import { redirect } from "next/navigation"
import { Suspense } from "react"
import { HomeSkeleton, NoWorkspace } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SidebarInset } from "@/components/ui/sidebar"
import { useCreateParam } from "@/hooks/use-create-param"
import { useLastWorkspace } from "@/hooks/use-last-workspace"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { workspaceHref } from "@/lib/routes"

export default function RootPage() {
  return (
    <SidebarInset className="overflow-y-auto">
      <Suspense fallback={<HomeSkeleton />}>
        <WorkspaceRedirect />
      </Suspense>
    </SidebarInset>
  )
}

function WorkspaceRedirect() {
  const lastWorkspace = useLastWorkspace()
  const workspaces = useWorkspaces()
  const { open: openCreate } = useCreateParam()
  const target = lastWorkspace ?? workspaces.data?.[0]?.id

  if (target !== undefined) {
    redirect(workspaceHref(target))
  }
  if (workspaces.isSuccess) {
    return <NoWorkspace onCreate={() => openCreate("workspace")} />
  }
  if (workspaces.isError) {
    return <ApiErrorNotice state={workspaces.error} onRetry={() => void workspaces.refetch()} className="m-list-gap" />
  }
  return <HomeSkeleton />
}
