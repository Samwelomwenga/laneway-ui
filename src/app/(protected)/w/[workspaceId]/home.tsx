"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { BoardGrid, EmptyWorkspace, HomeHeader, HomeSkeleton, WorkspaceNotFound } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { Skeleton } from "@/components/ui/skeleton"
import { useBoardFilters } from "@/hooks/use-board-filters"
import { useBoards } from "@/hooks/use-boards"
import { useCreateParam } from "@/hooks/use-create-param"
import { forgetWorkspace, rememberWorkspace, useLastWorkspace } from "@/hooks/use-last-workspace"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { isMissingOrHidden } from "@/lib/api/errors"
import { workspaceKeys } from "@/lib/queries/keys"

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
  const loaded = boards.isSuccess
  const lastWorkspace = useLastWorkspace()
  const refused = isMissingOrHidden(boards.error)
  const [fallingBack, setFallingBack] = useState(false)
  if (refused && workspaceId === lastWorkspace && !fallingBack) {
    setFallingBack(true)
  }

  useEffect(() => {
    if (loaded) {
      rememberWorkspace(workspaceId)
    }
  }, [loaded, workspaceId])

  if (fallingBack) {
    return <FallBackToNewest workspaceId={workspaceId} />
  }
  if (refused) {
    return <WorkspaceNotFound />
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

function FallBackToNewest({ workspaceId }: Readonly<{ workspaceId: string }>) {
  const router = useRouter()
  const queryClient = useQueryClient()
  useEffect(() => {
    forgetWorkspace(workspaceId)
    void queryClient.invalidateQueries({
      queryKey: workspaceKeys.infinite(),
    })
    router.replace("/")
  }, [queryClient, router, workspaceId])
  return <HomeSkeleton />
}
