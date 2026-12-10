"use client"

import type { BoardCallbacks } from "@/components/board/board"
import type { BoardData, MemberEdits, MemberWrite } from "@/types/board"
import { redirect, useParams, usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import { useCardHistory } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-history"
import { NotFound } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { BoardScreen } from "@/components/board/board-screen"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { lastAdminRefusal, useBoardMembers, useChangeMemberRole, useLeaveBoard, useRemoveBoardMember } from "@/hooks/use-board-members"
import { useBoard } from "@/hooks/use-boards"
import { useArchiveCard, useCreateCard, useMoveCard } from "@/hooks/use-cards"
import { rememberWorkspace } from "@/hooks/use-last-workspace"
import { useArchiveList, useCreateList, useMoveList, useRenameList } from "@/hooks/use-lists"
import { usePanelParam } from "@/hooks/use-panel-param"
import { isMissingOrHidden, SessionEndedError } from "@/lib/api/errors"
import { mayEditBoard } from "@/lib/members"
import { boardHref, cardHref } from "@/lib/routes"

export function BoardRoute() {
  const { workspaceId, boardId } = useParams<{ workspaceId: string, boardId: string }>()
  return <BoardContainer key={boardId} workspaceId={workspaceId} boardId={boardId} />
}

function failed(error: unknown) {
  return error !== null && !(error instanceof SessionEndedError)
}

function BoardContainer({ workspaceId, boardId }: Readonly<{ workspaceId: string, boardId: string }>) {
  const pathname = usePathname()
  const router = useRouter()
  const cardHistory = useCardHistory()
  const { board, error, refetch } = useBoard(boardId)
  const members = useBoardMembers(boardId)
  const writesFor = useBoardWrites(boardId)
  const memberEditsFor = useMemberWrites(workspaceId, boardId)
  const { panel, setPanel } = usePanelParam()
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
        onOpenCard={(cardId) => {
          cardHistory.markOpenedFromBoard(cardId)
          router.push(cardHref(workspaceId, boardId, cardId))
        }}
        viewer={board.viewer}
        {...writesFor(board)}
        members={members.data}
        allMembersLoaded={!members.hasNextPage}
        memberEdits={memberEditsFor(board)}
        panel={panel}
        onPanelChange={setPanel}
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

function useBoardWrites(boardId: string) {
  const createList = useCreateList(boardId)
  const createCard = useCreateCard(boardId)
  const renameList = useRenameList(boardId)
  const archiveList = useArchiveList(boardId)
  const archiveCard = useArchiveCard(boardId)
  const moveCard = useMoveCard(boardId)
  const moveList = useMoveList(boardId)

  return (board: BoardData): BoardCallbacks => {
    if (!mayEditBoard(board.viewer))
      return {}
    const listName = (listId: string) => board.lists.find(list => list.id === listId)?.name ?? ""
    const cardTitle = (cardId: string) => board.lists.flatMap(list => list.cards).find(card => card.id === cardId)?.title ?? ""
    return {
      onAddList: name => createList({ name }),
      onAddCard: (listId, title) => createCard(listId, { title }),
      onRenameList: (listId, name) => renameList({
        listId,
        from: listName(listId),
        name,
      }),
      onArchiveList: listId => archiveList({
        listId,
        name: listName(listId),
      }),
      onArchiveCard: cardId => archiveCard({
        cardId,
        title: cardTitle(cardId),
      }),
      onMoveCard: (cardId, { listId, index }, onRollback) => moveCard({
        cardId,
        title: cardTitle(cardId),
        listId,
        listName: listName(listId),
        index,
        onRollback,
      }),
      onMoveList: (listId, index) => moveList({
        listId,
        name: listName(listId),
        index,
      }),
    }
  }
}

async function memberWrite(write: Promise<unknown>): MemberWrite {
  try {
    await write
    return { status: "saved" }
  }
  catch (error) {
    const message = lastAdminRefusal(error)
    return message === undefined
      ? { status: "failed" }
      : { status: "refused", message }
  }
}

function useMemberWrites(workspaceId: string, boardId: string) {
  const changeRole = useChangeMemberRole(boardId)
  const remove = useRemoveBoardMember(boardId)
  const leave = useLeaveBoard(workspaceId, boardId)

  return ({ viewer }: BoardData): MemberEdits => {
    const ref = ({ id, fullName }: { id: string, fullName: string }) => ({ memberId: id, fullName })
    const onLeave: MemberEdits["onLeave"] = async () => memberWrite(leave.mutateAsync(viewer.userId))
    if (viewer.role === "admin") {
      return {
        onChangeRole: async (member, role) => memberWrite(changeRole.mutateAsync({
          ...ref(member),
          role,
        })),
        onRemove: async member => memberWrite(remove.mutateAsync(ref(member))),
        onLeave,
      }
    }
    return viewer.role === "normal"
      ? { onLeave }
      : {}
  }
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
