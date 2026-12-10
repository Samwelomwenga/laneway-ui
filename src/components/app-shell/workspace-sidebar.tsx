"use client"

import { useParams, useRouter } from "next/navigation"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { BoardsGroup } from "@/components/app-shell/boards-group"
import { WorkspaceGroup } from "@/components/app-shell/workspace-group"
import { WorkspaceSwitcher } from "@/components/app-shell/workspace-switcher"
import { useWorkspaceAbility } from "@/hooks/use-abilities"
import { useBoardFilters } from "@/hooks/use-board-filters"
import { useBoards } from "@/hooks/use-boards"
import { useCreateParam } from "@/hooks/use-create-param"
import { useLastWorkspace } from "@/hooks/use-last-workspace"
import { useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { isMissingOrHidden } from "@/lib/api/errors"
import { boardHref, workspaceHref } from "@/lib/routes"

type RouteParams = { workspaceId?: string, boardId?: string }

/** Reads the workspace from the URL, or the last one visited where the URL names none. */
export function WorkspaceSidebar({ footer }: Readonly<{ footer: React.ReactNode }>) {
  const router = useRouter()
  const params = useParams<RouteParams>()
  const lastWorkspace = useLastWorkspace()
  const workspaceId = params.workspaceId ?? lastWorkspace ?? undefined
  const { search, filtered } = useBoardFilters()
  const workspaces = useWorkspaces()
  const { open: openCreate } = useCreateParam()
  const boards = useBoards(workspaceId === undefined
    ? undefined
    : { workspaceId, ...search })

  const items = workspaces.data ?? []
  const current = items.find(workspace => workspace.id === workspaceId)
  const none = workspaces.isSuccess && items.length === 0
  const showBoards = !none && workspaceId !== undefined && !isMissingOrHidden(boards.error)
  const { ability } = useWorkspaceAbility(showBoards ? workspaceId : undefined)
  const mayReadMembers = ability?.can("read", "WorkspaceMember") ?? false
  const members = useWorkspaceMembers(showBoards && mayReadMembers
    ? workspaceId
    : undefined)

  return (
    <AppSidebar
      switcher={(
        <WorkspaceSwitcher
          workspaces={items}
          current={current}
          placeholder={switcherPlaceholder(workspaces.isPending, none)}
          hasNextPage={workspaces.hasNextPage}
          isFetchingNextPage={workspaces.isFetchingNextPage}
          fetchNextPage={workspaces.fetchNextPage}
          onPick={id => router.push(workspaceHref(id))}
          onCreate={() => openCreate("workspace")}
          notice={<ApiErrorNotice state={workspaces.error} onRetry={() => void workspaces.refetch()} />}
        />
      )}
      footer={footer}
    >
      {showBoards && mayReadMembers && members.isSuccess && <WorkspaceGroup workspaceId={workspaceId} memberCount={members.data.totalCount} />}
      {showBoards && (
        <BoardsGroup
          boards={(boards.data?.boards ?? []).map(board => ({
            id: board.id,
            name: board.name,
            href: boardHref(workspaceId, board.id),
          }))}
          currentBoardId={params.boardId}
          count={filtered
            ? undefined
            : boards.data?.totalCount}
          pending={boards.isPending}
          paging={boards}
          onCreate={current?.boardOnly === true
            ? undefined
            : () => openCreate("board")}
          notice={<ApiErrorNotice state={boards.error} onRetry={() => void boards.refetch()} />}
        />
      )}
    </AppSidebar>
  )
}

function switcherPlaceholder(pending: boolean, none: boolean): string {
  if (pending) {
    return "Loading"
  }
  return none
    ? "No workspace yet"
    : "Pick a workspace"
}
