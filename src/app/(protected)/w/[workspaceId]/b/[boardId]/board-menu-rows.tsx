"use client"

import type { useSetBoardArchived } from "@/hooks/use-boards"
import type { AppAbility } from "@/lib/abilities"
import type { ArchivedItem } from "@/types/archived"
import type { BoardData } from "@/types/board"
import type { BoardMenuRow } from "@/types/side-panel"
import { Archive02Icon, ArchiveArrowDownIcon, ArrowMoveUpRightIcon, Delete02Icon, InformationCircleIcon, Settings01Icon } from "@hugeicons/core-free-icons"
import { parseAsStringLiteral, useQueryState } from "nuqs"
import { useState } from "react"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { AboutView } from "@/components/side-panel/views/about-view"
import { ARCHIVED_KINDS, ArchivedItemsView } from "@/components/side-panel/views/archived-items-view"
import { ArchiveBoardView, RestoreOrDeleteView } from "@/components/side-panel/views/board-lifecycle-views"
import { MoveBoardView } from "@/components/side-panel/views/move-board-view"
import { SettingsView } from "@/components/side-panel/views/settings-view"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspaceAbilities } from "@/hooks/use-abilities"
import { useArchivedItems, useDeleteArchived, useRestoreArchived } from "@/hooks/use-archived"
import { useBoardSettings, useUpdateBoardSettings } from "@/hooks/use-board-settings"
import { useDeleteBoard, useMoveBoard, useUpdateBoard } from "@/hooks/use-boards"
import { usePanelParam } from "@/hooks/use-panel-param"
import { useWorkspace, useWorkspaces } from "@/hooks/use-workspaces"
import { ApiError, SessionEndedError } from "@/lib/api/errors"
import { isBoardGone } from "@/lib/board/board-writes"

export function useBoardMenuRows(boardId: string, setArchived: ReturnType<typeof useSetBoardArchived>) {
  const updateBoard = useUpdateBoard(boardId)
  const deleteBoard = useDeleteBoard(boardId)
  const { setPanel } = usePanelParam()

  return (board: BoardData, ability: AppAbility): BoardMenuRow[] => {
    const canUpdate = ability.can("update", "Board")
    const canArchive = ability.can("archive", "Board")
    const canDelete = ability.can("delete", "Board")
    return [
      {
        id: "about",
        label: "About this board",
        icon: InformationCircleIcon,
        available: true,
        view: (
          <AboutContainer
            board={board}
            onSaveDescription={canUpdate
              ? (description: string) => updateBoard({ description })
              : undefined}
          />
        ),
      },
      {
        id: "settings",
        label: "Settings",
        icon: Settings01Icon,
        available: true,
        view: <SettingsContainer boardId={boardId} ability={ability} />,
      },
      {
        id: "archived",
        label: "Archived items",
        icon: ArchiveArrowDownIcon,
        available: true,
        view: <ArchivedContainer boardId={boardId} board={board} ability={ability} />,
      },
      {
        id: "move",
        label: "Move board",
        icon: ArrowMoveUpRightIcon,
        available: ability.can("move", "Board"),
        view: <MoveContainer boardId={boardId} workspaceId={board.workspaceId} />,
      },
      board.isArchived
        ? {
            id: "restore-or-delete",
            label: "Restore or delete board",
            icon: Delete02Icon,
            available: canArchive || canDelete,
            view: (
              <RestoreOrDeleteView
                name={board.name}
                {...(canArchive && {
                  onRestore: () => setArchived.mutate(false, {
                    onSuccess: () => setPanel(null),
                  }),
                })}
                restoring={setArchived.isPending}
                {...(canDelete && {
                  onDelete: () => deleteBoard.mutate({
                    workspaceId: board.workspaceId,
                    name: board.name,
                  }),
                })}
                deleting={deleteBoard.isPending}
              />
            ),
          }
        : {
            id: "archive",
            label: "Archive board",
            icon: Archive02Icon,
            available: canArchive,
            view: (
              <ArchiveBoardView
                onArchive={() => setArchived.mutate(true, {
                  onSuccess: () => setPanel(null),
                })}
                archiving={setArchived.isPending}
              />
            ),
          },
    ]
  }
}

type AboutContainerProps = Readonly<{
  board: BoardData
  onSaveDescription: ((description: string) => void) | undefined
}>

function AboutContainer({ board, onSaveDescription }: AboutContainerProps) {
  const workspace = useWorkspace(board.workspaceId)
  return (
    <AboutView
      name={board.name}
      description={board.description}
      workspaceName={workspace.data?.name}
      visibility={board.visibility}
      onSaveDescription={onSaveDescription}
    />
  )
}

function boardWriteError(error: Error | null, fallback: string): string | undefined {
  if (error === null || error instanceof SessionEndedError || isBoardGone(error))
    return undefined
  if (!(error instanceof ApiError))
    return fallback
  return [400, 403, 409].includes(error.status)
    ? error.message
    : fallback
}

function SettingsContainer({ boardId, ability }: Readonly<{ boardId: string, ability: AppAbility }>) {
  const settings = useBoardSettings(boardId)
  const save = useUpdateBoardSettings(boardId)
  if (settings.error !== null) {
    return <ApiErrorNotice state={settings.error} onRetry={() => void settings.refetch()} className="mx-6" />
  }
  if (settings.data === undefined) {
    return (
      <div className="flex flex-col gap-form-gap px-6 pt-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-control" />
        <Skeleton className="h-control" />
      </div>
    )
  }
  return (
    <SettingsView
      settings={settings.data}
      access={ability.can("update", "BoardSettings")
        ? {
            kind: "edit",
            onSave: values => save.mutate(values),
          }
        : { kind: "read", refusal: ability.relevantRuleFor("update", "BoardSettings")?.reason }}
      saving={save.isPending}
      error={boardWriteError(save.error, "Couldn't save the settings.")}
    />
  )
}

function MoveContainer({ boardId, workspaceId }: Readonly<{ boardId: string, workspaceId: string }>) {
  const workspaces = useWorkspaces()
  const move = useMoveBoard(boardId)
  const [checkedIds, setCheckedIds] = useState<readonly string[]>([])
  const abilities = useWorkspaceAbilities(checkedIds)
  const chosen = checkedIds.at(-1)
  if (workspaces.error !== null) {
    return <ApiErrorNotice state={workspaces.error} onRetry={() => void workspaces.refetch()} className="mx-6" />
  }
  if (workspaces.data === undefined) {
    return (
      <div className="flex flex-col gap-form-gap px-6 pt-2">
        <Skeleton className="h-control" />
        <Skeleton className="h-control" />
      </div>
    )
  }
  const refusal = (id: string) => {
    const state = abilities.get(id)
    if (state?.error)
      return "Couldn't check this workspace."
    if (state?.ability === undefined || state.ability.can("move", "Board"))
      return undefined
    return state.ability.relevantRuleFor("move", "Board")?.reason
  }
  const destinations = workspaces.data
    .filter(workspace => workspace.id !== workspaceId)
    .map(workspace => ({
      id: workspace.id,
      name: workspace.name,
      refusal: refusal(workspace.id),
    }))
  return (
    <MoveBoardView
      destinations={destinations}
      chosen={chosen}
      onChoose={id => setCheckedIds(previous => [
        ...previous.filter(other => other !== id),
        id,
      ])}
      checkingChosen={chosen !== undefined && abilities.get(chosen)?.ability === undefined}
      onMove={to => move.mutate({ from: workspaceId, to })}
      moving={move.isPending}
      error={boardWriteError(move.error, "Couldn't move the board.")}
      {...(workspaces.hasNextPage && {
        onLoadMore: () => void workspaces.fetchNextPage(),
        loadingMore: workspaces.isFetchingNextPage,
      })}
    />
  )
}

function ArchivedContainer({ boardId, board, ability }: Readonly<{ boardId: string, board: BoardData, ability: AppAbility }>) {
  const [kind, setKind] = useQueryState("archived", parseAsStringLiteral(ARCHIVED_KINDS).withDefault("cards"))
  const [searchTerm, setSearchTerm] = useState("")
  const items = useArchivedItems(boardId, kind, searchTerm === ""
    ? undefined
    : searchTerm)
  const restore = useRestoreArchived(boardId)
  const remove = useDeleteArchived(boardId)
  const subject = kind === "cards"
    ? "Card"
    : "List"
  const ref = ({ id, name }: ArchivedItem) => ({ kind, id, name })
  return (
    <ArchivedItemsView
      kind={kind}
      onKindChange={next => void setKind(next)}
      searchTerm={searchTerm}
      onSearch={setSearchTerm}
      items={items.data ?? "loading"}
      failure={items.error === null
        ? undefined
        : <ApiErrorNotice state={items.error} onRetry={() => void items.refetch()} />}
      listName={listId => board.lists.find(list => list.id === listId)?.name}
      {...(ability.can("archive", subject) && {
        onRestore: (item: ArchivedItem) => restore(ref(item)),
      })}
      {...(ability.can("delete", subject) && {
        onDelete: (item: ArchivedItem) => remove(ref(item)),
      })}
      {...(items.hasNextPage && {
        onLoadMore: () => void items.fetchNextPage(),
        loadingMore: items.isFetchingNextPage,
      })}
    />
  )
}
