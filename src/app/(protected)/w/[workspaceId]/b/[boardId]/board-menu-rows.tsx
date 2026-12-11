"use client"

import type { AppAbility } from "@/lib/abilities"
import type { BoardData } from "@/types/board"
import type { BoardMenuRow } from "@/types/side-panel"
import { InformationCircleIcon, Settings01Icon } from "@hugeicons/core-free-icons"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { AboutView } from "@/components/side-panel/views/about-view"
import { SettingsView } from "@/components/side-panel/views/settings-view"
import { Skeleton } from "@/components/ui/skeleton"
import { useBoardSettings, useUpdateBoardSettings } from "@/hooks/use-board-settings"
import { useUpdateBoard } from "@/hooks/use-boards"
import { useWorkspace } from "@/hooks/use-workspaces"
import { ApiError, SessionEndedError } from "@/lib/api/errors"

export function useBoardMenuRows(boardId: string) {
  const updateBoard = useUpdateBoard(boardId)

  return (board: BoardData, ability: AppAbility): BoardMenuRow[] => {
    const canUpdate = ability.can("update", "Board")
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

/** A 404 already toasted and left the board, so only the rest show under the form. */
function settingsError(error: Error | null): string | undefined {
  if (error === null || error instanceof SessionEndedError)
    return undefined
  if (!(error instanceof ApiError))
    return "Couldn't save the settings."
  if (error.status === 404)
    return undefined
  return [400, 403, 409].includes(error.status)
    ? error.message
    : "Couldn't save the settings."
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
  const canSave = ability.can("update", "BoardSettings")
  return (
    <SettingsView
      settings={settings.data}
      onSave={canSave
        ? values => save.mutate(values)
        : undefined}
      refusal={canSave
        ? undefined
        : ability.relevantRuleFor("update", "BoardSettings")?.reason}
      saving={save.isPending}
      error={settingsError(save.error)}
    />
  )
}
