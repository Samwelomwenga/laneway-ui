"use client"

import { redirect } from "next/navigation"
import { Suspense } from "react"
import { GoogleErrorToast } from "@/app/(protected)/google-error-toast"
import { HomeSkeleton, NoWorkspace } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SidebarInset } from "@/components/ui/sidebar"
import { useCreateParam } from "@/hooks/use-create-param"
import { useUnreadGoogleReturn } from "@/hooks/use-google-return"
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
  const googleReturn = useUnreadGoogleReturn()
  // laneway-api returns here from Google for the pending deletion and accept screens.
  const mayBeGated = googleReturn.unread && !workspaces.isSuccess
  const target = mayBeGated
    ? undefined
    : lastWorkspace ?? workspaces.data?.[0]?.id

  if (googleReturn.error !== null && workspaces.isSuccess) {
    return (
      <GoogleErrorToast
        googleError={googleReturn.error}
        next={target === undefined
          ? "/"
          : workspaceHref(target)}
      />
    )
  }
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
