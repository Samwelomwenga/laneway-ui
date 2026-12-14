"use client"

import type { BoardCallbacks } from "@/components/board/board"
import type { InviteListProps } from "@/components/members/invite-list"
import type { AppAbility } from "@/lib/abilities"
import type { BoardRole } from "@/lib/members"
import type { BoardData, BoardMember, MemberEdits, MemberWrite, Viewer } from "@/types/board"
import type { Adding, AddTarget } from "@/types/people"
import { subject } from "@casl/ability"
import { Activity01Icon, Copy01Icon } from "@hugeicons/core-free-icons"
import { redirect, useParams, usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { BoardActivity } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/board-activity"
import { CopyBoardPanel, useBoardCopyJobs } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/board-copies"
import { useBoardMenuRows } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/board-menu-rows"
import { CardCopyDialog } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-copy"
import { useCardHistory } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-history"
import { ListCopyDialog } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/list-copy"
import { NotFound } from "@/app/(protected)/w/[workspaceId]/home-screen"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { BoardScreen, MENU_PANEL } from "@/components/board/board-screen"
import { CopyJobRows } from "@/components/copies/copy-job-rows"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { useBoardAbility } from "@/hooks/use-abilities"
import { lastAdminRefusal, useAddBoardMember, useBoardMembers, useChangeMemberRole, useJoinBoard, useLeaveBoard, useRemoveBoardMember } from "@/hooks/use-board-members"
import { useBoard, useSetBoardArchived, useUpdateBoard } from "@/hooks/use-boards"
import { useArchiveCard, useCreateCard, useMoveCard } from "@/hooks/use-cards"
import { useInvites, useRevokeInvite } from "@/hooks/use-invites"
import { rememberWorkspace } from "@/hooks/use-last-workspace"
import { useArchiveList, useCreateList, useMoveList, useRenameList } from "@/hooks/use-lists"
import { usePanelParam } from "@/hooks/use-panel-param"
import { isMissingOrHidden, SessionEndedError } from "@/lib/api/errors"
import { BOARD_ROLES, ROLES } from "@/lib/members"
import { boardHref, cardHref } from "@/lib/routes"

export function BoardRoute() {
  const { workspaceId, boardId } = useParams<{ workspaceId: string, boardId: string }>()
  return <BoardContainer key={boardId} workspaceId={workspaceId} boardId={boardId} />
}

function failed(error: unknown) {
  return error !== null && !(error instanceof SessionEndedError)
}

function memberSubject(userId: string) {
  return subject("BoardMember", {
    user: { id: userId },
  })
}

const READ_ONLY_ROLES = new Set<Viewer["role"]>(["None", "Observer"])

function BoardContainer({ workspaceId, boardId }: Readonly<{ workspaceId: string, boardId: string }>) {
  const pathname = usePathname()
  const router = useRouter()
  const cardHistory = useCardHistory()
  const { board, userId, error: boardError, refetch } = useBoard(boardId)
  const { ability, role, error: abilityError, refetch: refetchAbility } = useBoardAbility(boardId)
  const members = useBoardMembers(boardId)
  const invites = useInvites({ boardId }, ability?.can("read", "Invite") ?? false)
  const writesFor = useBoardWrites(boardId)
  const memberEditsFor = useMemberWrites(workspaceId, boardId)
  const peopleFor = usePeopleWrites(boardId)
  const join = useJoinBoard(boardId)
  const updateBoard = useUpdateBoard(boardId)
  const setArchived = useSetBoardArchived(boardId)
  const menuRowsFor = useBoardMenuRows(boardId, setArchived)
  const { panel, setPanel } = usePanelParam()
  const [copying, setCopying] = useState<string>()
  const [copyingList, setCopyingList] = useState<string>()
  const copyJobs = useBoardCopyJobs(boardId, board, userId, panel === MENU_PANEL)
  const error = boardError ?? abilityError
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
        <ApiErrorNotice
          state={error}
          onRetry={() => void Promise.all([
            refetch(),
            refetchAbility(),
          ])}
          className="mx-list-gap"
        />
      </SidebarInset>
    )
  }
  if (board === undefined || userId === undefined || ability === undefined || role === undefined) {
    return <BoardSkeleton />
  }
  if (board.workspaceId !== workspaceId) {
    const rest = pathname.slice(boardHref(workspaceId, boardId).length)
    redirect(boardHref(board.workspaceId, boardId) + rest)
  }

  const viewer: Viewer = { userId, role }
  const people = peopleFor(ability)

  return (
    <>
      <RememberWorkspace workspaceId={workspaceId} />
      <BoardScreen
        name={board.name}
        {...(ability.can("update", "Board") && {
          onRename: (name: string) => updateBoard({ name }),
        })}
        menuRows={[
          {
            id: "activity",
            label: "Activity",
            icon: Activity01Icon,
            available: true,
            view: <BoardActivity boardId={boardId} />,
          },
          {
            id: "copy-board",
            label: "Copy board",
            icon: Copy01Icon,
            available: true,
            view: <CopyBoardPanel boardId={boardId} boardName={board.name} workspaceId={workspaceId} onDone={() => setPanel(MENU_PANEL)} />,
          },
          ...menuRowsFor(board, ability),
        ]}
        lists={board.lists}
        onOpenCard={(cardId) => {
          cardHistory.markOpenedFromBoard(cardId)
          router.push(cardHref(workspaceId, boardId, cardId))
        }}
        viewer={viewer}
        observerNote={READ_ONLY_ROLES.has(role)
          ? ability.relevantRuleFor("update", "Card")?.reason
          : undefined}
        archived={board.isArchived
          ? {
              ...(ability.can("archive", "Board") && {
                onRestore: () => setArchived.mutate(false),
              }),
              restoring: setArchived.isPending,
            }
          : undefined}
        {...writesFor(board, ability)}
        {...(ability.can("create", "Card") && { onCopyCard: setCopying })}
        {...(ability.can("create", "List") && { onCopyList: setCopyingList })}
        members={members.data}
        allMembersLoaded={!members.hasNextPage}
        memberEdits={memberEditsFor(viewer, ability, members.data ?? [])}
        adding={people.adding}
        invites={invites.data !== undefined && ability.can("read", "Invite")
          ? {
            invites: invites.data,
            hasNextPage: invites.hasNextPage,
            isFetchingNextPage: invites.isFetchingNextPage,
            onLoadMore: () => void invites.fetchNextPage(),
            onRevoke: people.onRevoke,
          } satisfies InviteListProps
          : undefined}
        {...(ability.can("join", "Board") && {
          onJoin: () => join.mutate(userId),
          joining: join.isPending,
        })}
        panel={panel}
        onPanelChange={setPanel}
        menuJobs={<CopyJobRows jobs={copyJobs.rows} onDismiss={copyJobs.onDismiss} onShown={copyJobs.markFinishedSeen} />}
        {...(copyJobs.dot && { menuDot: copyJobs.dot })}
        membersNotice={failed(members.error) && (
          <p role="alert" className="text-meta text-destructive">
            Couldn't load the members.
            {" "}
            <Button variant="link" size="inline" onClick={() => void members.refetch()}>Try again</Button>
          </p>
        )}
      />
      {copying !== undefined && (
        <CardCopyDialog
          key={copying}
          boardId={boardId}
          cardId={copying}
          lists={board.lists}
          onClosed={() => setCopying(undefined)}
        />
      )}
      {copyingList !== undefined && (
        <ListCopyDialog
          key={copyingList}
          boardId={boardId}
          boardName={board.name}
          listId={copyingList}
          lists={board.lists}
          onClosed={() => setCopyingList(undefined)}
        />
      )}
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

  return (board: BoardData, ability: AppAbility): BoardCallbacks => {
    const listName = (listId: string) => board.lists.find(list => list.id === listId)?.name ?? ""
    const cardTitle = (cardId: string) => board.lists.flatMap(list => list.cards).find(card => card.id === cardId)?.title ?? ""
    return {
      ...(ability.can("create", "List") && {
        onAddList: (name: string) => createList({ name }),
      }),
      ...(ability.can("create", "Card") && {
        onAddCard: (listId: string, title: string) => createCard(listId, { title }),
      }),
      ...(ability.can("update", "List") && {
        onRenameList: (listId: string, name: string) => renameList({
          listId,
          from: listName(listId),
          name,
        }),
      }),
      ...(ability.can("archive", "List") && {
        onArchiveList: (listId: string) => archiveList({
          listId,
          name: listName(listId),
        }),
      }),
      ...(ability.can("archive", "Card") && {
        onArchiveCard: (cardId: string) => archiveCard({
          cardId,
          title: cardTitle(cardId),
        }),
      }),
      ...(ability.can("move", "Card") && {
        onMoveCard: ((cardId, { listId, index }, onRollback) => moveCard({
          cardId,
          title: cardTitle(cardId),
          listId,
          listName: listName(listId),
          index,
          onRollback,
        })) satisfies BoardCallbacks["onMoveCard"],
      }),
      ...(ability.can("move", "List") && {
        onMoveList: (listId: string, index: number) => moveList({
          listId,
          name: listName(listId),
          index,
        }),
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

  return (viewer: Viewer, ability: AppAbility, members: readonly BoardMember[]): MemberEdits => {
    const ref = ({ id, fullName }: { id: string, fullName: string }) => ({ memberId: id, fullName })
    const removesOthers = members.some(member => member.id !== viewer.userId && ability.can("delete", memberSubject(member.id)))
    return {
      ...(ability.can("update", "BoardMember") && {
        onChangeRole: async (member: BoardMember, role: BoardRole) => memberWrite(changeRole.mutateAsync({
          ...ref(member),
          role,
        })),
      }),
      ...(removesOthers && {
        onRemove: async (member: BoardMember) => memberWrite(remove.mutateAsync(ref(member))),
      }),
      ...(ability.can("delete", memberSubject(viewer.userId)) && {
        onLeave: async () => memberWrite(leave.mutateAsync(viewer.userId)),
      }),
    }
  }
}

function usePeopleWrites(boardId: string) {
  const add = useAddBoardMember(boardId)
  const revoke = useRevokeInvite({ boardId })

  return (ability: AppAbility) => ({
    adding: ability.can("create", "BoardMember")
      ? {
        place: "board",
        roles: BOARD_ROLES
          .filter(role => role !== "admin" || ability.can("create", subject("BoardMember", { role: "Admin" })))
          .map(role => ({ value: role, label: ROLES[role].name })),
        defaultRole: "normal",
        onAdd: async (target: AddTarget, role: BoardRole) => add({ target, role }),
      } satisfies Adding
      : undefined,
    onRevoke: ability.can("delete", "Invite")
      ? ({ id }: { id: string }) => revoke({ inviteId: id })
      : undefined,
  })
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
