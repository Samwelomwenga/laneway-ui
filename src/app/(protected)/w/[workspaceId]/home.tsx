"use client"

import Link from "next/link"
import { redirect, useParams } from "next/navigation"
import { useEffect, useState } from "react"
import { BoardGrid, EmptyWorkspace, HomeHeader, HomeSkeleton, NotFound, NoWorkspace } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { MemberStack } from "@/components/members/member-stack"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspaceAbility } from "@/hooks/use-abilities"
import { useBoardFilters } from "@/hooks/use-board-filters"
import { useBoards } from "@/hooks/use-boards"
import { useCreateParam } from "@/hooks/use-create-param"
import { rememberWorkspace, useLastWorkspace } from "@/hooks/use-last-workspace"
import { useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { isMissingOrHidden } from "@/lib/api/errors"
import { workspaceHref, workspaceSettingsHref } from "@/lib/routes"

export function Home() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  return <WorkspaceHome key={workspaceId} workspaceId={workspaceId} />
}

function WorkspaceHome({ workspaceId }: Readonly<{ workspaceId: string }>) {
  const { filters, search, filtered, setFilters, clearFilters } = useBoardFilters()
  const [clearCount, setClearCount] = useState(0)
  const workspaces = useWorkspaces()
  const { open: openCreate } = useCreateParam()
  const boards = useBoards({ workspaceId, ...search })
  const { ability } = useWorkspaceAbility(workspaceId)
  const mayReadMembers = ability?.can("read", "WorkspaceMember") ?? false
  const members = useWorkspaceMembers(mayReadMembers ? workspaceId : undefined)
  const loaded = boards.isSuccess
  const lastWorkspace = useLastWorkspace()
  const refused = isMissingOrHidden(boards.error)

  useEffect(() => {
    if (loaded) {
      rememberWorkspace(workspaceId)
    }
  }, [loaded, workspaceId])

  if (refused && workspaceId === lastWorkspace) {
    if (workspaces.isPending) {
      return <HomeSkeleton />
    }
    const newest = workspaces.data?.find(workspace => workspace.id !== workspaceId)
    if (newest !== undefined) {
      redirect(workspaceHref(newest.id))
    }
    if (workspaces.isSuccess) {
      return <NoWorkspace onCreate={() => openCreate("workspace")} />
    }
  }
  if (refused) {
    return <NotFound title="This workspace doesn't exist, or you can't see it." />
  }

  const current = workspaces.data?.find(workspace => workspace.id === workspaceId)
  const onCreate = current?.boardOnly === true
    ? undefined
    : () => openCreate("board")

  return (
    <>
      <HomeHeader
        name={workspaces.isPending
          ? <Skeleton className="h-7 w-40" />
          : current?.name ?? "Boards"}
        count={boards.data?.totalCount}
        filtered={filtered}
        onCreate={onCreate}
        actions={mayReadMembers && members.isSuccess && (
          <MemberStack
            members={members.data.members}
            totalCount={members.data.totalCount}
            label="Workspace members"
            className="self-center"
            nativeButton={false}
            render={<Link href={workspaceSettingsHref(workspaceId, "members")} />}
          />
        )}
      />
      <ApiErrorNotice state={boards.error} onRetry={() => void boards.refetch()} className="mx-list-gap mb-4" />
      {!boards.isError && (
        <BoardGrid
          workspaceId={workspaceId}
          boards={boards.data?.boards}
          filters={filters}
          filtered={filtered}
          emptyWorkspace={<EmptyWorkspace onCreate={onCreate} />}
          clearCount={clearCount}
          paging={boards}
          onFilter={changes => void setFilters(changes)}
          onClear={() => {
            setClearCount(count => count + 1)
            void clearFilters()
          }}
        />
      )}
    </>
  )
}
