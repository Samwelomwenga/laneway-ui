"use client"

import type { BoardListData } from "@/types/board"
import type { WorkspaceBoardChoices } from "@/types/copies"
import { useState } from "react"
import { CopyDialog } from "@/components/copies/copy-dialog"
import { useBoardAbility } from "@/hooks/use-abilities"
import { useFirstBoardPages } from "@/hooks/use-boards"
import { useCopyList } from "@/hooks/use-copies"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { isGone } from "@/lib/api/errors"
import { destinationAccess } from "@/lib/copies/destination-access"

type ListCopyDialogProps = Readonly<{
  boardId: string
  boardName: string
  listId: string
  lists: BoardListData[]
  onClosed: () => void
}>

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
          boards: (boards[index] ?? []).filter(board => !board.isArchived),
        })),
        access: destinationAccess(destination.ability, destination.error, "List"),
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
