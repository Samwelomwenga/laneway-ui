"use client"

import { redirect, useParams, usePathname } from "next/navigation"
import { useEffect } from "react"
import { NotFound } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { BoardScreen } from "@/components/board/board-screen"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { useBoardMembers } from "@/hooks/use-board-members"
import { useBoard } from "@/hooks/use-boards"
import { rememberWorkspace } from "@/hooks/use-last-workspace"
import { isMissingOrHidden, SessionEndedError } from "@/lib/api/errors"
import { boardHref } from "@/lib/routes"

export function BoardRoute() {
  const { workspaceId, boardId } = useParams<{ workspaceId: string, boardId: string }>()
  return <BoardContainer key={boardId} workspaceId={workspaceId} boardId={boardId} />
}

function failed(error: unknown) {
  return error !== null && !(error instanceof SessionEndedError)
}

function BoardContainer({ workspaceId, boardId }: Readonly<{ workspaceId: string, boardId: string }>) {
  const pathname = usePathname()
  const { board, error, refetch } = useBoard(boardId)
  const members = useBoardMembers(boardId)
  if (isMissingOrHidden(error)) {
    return (
      <SidebarInset>
        <NotFound title="This board doesn't exist, or you can't see it." />
      </SidebarInset>
    )
  }
  if (failed(error)) {
    return (
      <SidebarInset>
        <BoardHeader name="" />
        <ApiErrorNotice state={error} onRetry={() => void refetch()} className="mx-list-gap" />
      </SidebarInset>
    )
  }
  if (board === undefined) {
    return <BoardSkeleton />
  }
  if (board.workspaceId !== workspaceId) {
    const rest = pathname.slice(boardHref(workspaceId, boardId).length)
    redirect(boardHref(board.workspaceId, boardId) + rest)
  }

  return (
    <>
      <RememberWorkspace workspaceId={workspaceId} />
      <BoardScreen
        name={board.name}
        lists={board.lists}
        labels={board.labels}
        viewer={board.viewer}
        members={members.data}
        membersNotice={failed(members.error) && (
          <p role="alert" className="text-meta text-destructive">
            Couldn't load the members.
            {" "}
            <Button variant="link" size="inline" onClick={() => void members.refetch()}>Try again</Button>
          </p>
        )}
      />
    </>
  )
}

function RememberWorkspace({ workspaceId }: Readonly<{ workspaceId: string }>) {
  useEffect(() => {
    rememberWorkspace(workspaceId)
  }, [workspaceId])
  return null
}

function BoardHeader({ name }: Readonly<{ name: React.ReactNode }>) {
  return (
    <header className="flex items-center gap-2 px-list-gap py-3">
      <SidebarTrigger label="Workspace and boards" />
      <h1 className="min-w-0 flex-1 truncate text-title">{name}</h1>
    </header>
  )
}

export function BoardSkeleton() {
  return (
    <SidebarInset>
      <BoardHeader name={<Skeleton className="h-7 w-48" />} />
      <div className="flex gap-list-gap overflow-hidden px-list-gap pt-7">
        {[5, 3, 4].map(cards => (
          <Skeleton key={cards} className="w-list-w shrink-0 rounded-list max-sm:w-list-w-phone" style={{ height: `${cards * 4 + 3}rem` }} />
        ))}
      </div>
    </SidebarInset>
  )
}
