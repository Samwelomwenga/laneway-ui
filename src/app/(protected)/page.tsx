"use client"

import { useRouter } from "next/navigation"
import { Suspense, useEffect } from "react"
import { HomeSkeleton } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { Mascot } from "@/components/mascot"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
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
  const router = useRouter()
  const lastWorkspace = useLastWorkspace()
  const workspaces = useWorkspaces()
  const { open: openCreate } = useCreateParam()
  const listWithoutRefusedWorkspace = workspaces.isRefetching
    ? undefined
    : workspaces.data
  const target = lastWorkspace ?? listWithoutRefusedWorkspace?.[0]?.id

  useEffect(() => {
    if (target !== undefined) {
      router.replace(workspaceHref(target))
    }
  }, [router, target])

  if (target === undefined && listWithoutRefusedWorkspace?.length === 0) {
    return <NoWorkspace onCreate={() => openCreate("workspace")} />
  }
  if (target === undefined && workspaces.isError) {
    return <ApiErrorNotice state={workspaces.error} onRetry={() => void workspaces.refetch()} className="m-list-gap" />
  }
  return <HomeSkeleton />
}

function NoWorkspace({ onCreate }: Readonly<{ onCreate: () => void }>) {
  return (
    <>
      <header className="flex items-center px-list-gap py-3">
        <SidebarTrigger label="Workspace and boards" />
      </header>
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Mascot expression="welcoming" size="hero" />
          </EmptyMedia>
          <EmptyTitle level={1}>Nowhere to put a board yet</EmptyTitle>
          <EmptyDescription>Boards live in a workspace. Make one for your team, or ask someone to add you to theirs.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={onCreate}>Create a workspace</Button>
        </EmptyContent>
      </Empty>
    </>
  )
}
