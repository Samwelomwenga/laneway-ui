"use client"

import type { AppAbility } from "@/lib/abilities"
import type { BoardListData } from "@/types/board"
import type { DestinationAccess, WorkspaceBoardChoices } from "@/types/copies"
import { useState } from "react"
import { CopyDialog } from "@/components/copies/copy-dialog"
import { useBoardAbility } from "@/hooks/use-abilities"
import { useFirstBoardPages } from "@/hooks/use-boards"
import { useCopyList } from "@/hooks/use-copies"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { isGone } from "@/lib/api/errors"

type ListCopyDialogProps = Readonly<{
  boardId: string
  boardName: string
  listId: string
  lists: BoardListData[]
  onClosed: () => void
}>

function accessIn(ability: AppAbility | undefined, error: Error | null): DestinationAccess {
  if (error !== null)
    return { state: "unknown" }
  if (ability === undefined)
    return { state: "checking" }
  return ability.can("create", "List")
    ? { state: "allowed" }
    : { state: "denied", reason: ability.relevantRuleFor("create", "List")?.reason }
}

export function ListCopyDialog({ boardId, boardName, listId, lists, onClosed }: ListCopyDialogProps) {
  const [open, setOpen] = useState(true)
  const [destinationId, setDestinationId] = useState(boardId)
  const copy = useCopyList(boardId, listId)
  const destination = useBoardAbility(destinationId)
  const workspaces = useWorkspaces().data ?? []
  const boards = useFirstBoardPages(workspaces.map(workspace => workspace.id))
  const [sourceAtOpen] = useState(() => lists.find(list => list.id === listId))
  if (!sourceAtOpen)
    return null

  return (
    <CopyDialog
      open={open}
      kind="list"
      target={{
        name: sourceAtOpen.name,
        cardCount: sourceAtOpen.cards.length,
        boardId,
        boardName,
        otherBoards: workspaces.map((workspace, index): WorkspaceBoardChoices => ({
          workspaceId: workspace.id,
          workspaceName: workspace.name,
          boards: boards[index] ?? [],
        })),
        access: accessIn(destination.ability, destination.error),
        onBoardChange: setDestinationId,
      }}
      pending={copy.isPending}
      error={isGone(copy.error)
        ? null
        : copy.error}
      onSubmit={values => copy.mutate({ ...values, sourceName: sourceAtOpen.name }, {
        onSuccess: () => setOpen(false),
        onError: (error) => {
          if (isGone(error))
            setOpen(false)
        },
      })}
      onOpenChange={setOpen}
      onClosed={onClosed}
    />
  )
}
