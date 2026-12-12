"use client"

import type { AppAbility } from "@/lib/abilities"
import type { Placement } from "@/lib/board/placement"
import type { CalendarDay } from "@/lib/card-fields"
import type { BoardCardData, BoardData, BoardLabel, CardEdits, ChecklistEdits, DescriptionState, LabelEdits } from "@/types/board"
import { useQuery } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"
import { useCardHistory } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-history"
import { cardOpenButton } from "@/components/board/move-motion"
import { CardDetail } from "@/components/card-detail/card-detail"
import { useToastManager } from "@/components/ui/toast"
import { useBoardAbility } from "@/hooks/use-abilities"
import { useDeleteArchivedCard, useRestoreArchivedCard } from "@/hooks/use-archived"
import { useBoard } from "@/hooks/use-boards"
import { useArchivedCard, useCardBody, useMoveCard, useToggleCardLabel, useUpdateCard } from "@/hooks/use-cards"
import { useCreateCheckItem, useCreateChecklist, useDeleteCheckItem, useDeleteChecklist, useMoveCheckItem, useMoveChecklist, useRenameCheckItem, useRenameChecklist, useSetChecklistArchived, useToggleCheckItem } from "@/hooks/use-checklists"
import { duplicateLabelRefusal, useCreateLabel, useDeleteLabel, useRenameLabel } from "@/hooks/use-labels"
import { useListNameOnBoard } from "@/hooks/use-lists"
import { profileQueries } from "@/hooks/use-profile"
import { isMissingOrHidden, SessionEndedError } from "@/lib/api/errors"
import { toWireColor, toWireDueDate } from "@/lib/board/board-view"
import { writeFailureMessage } from "@/lib/board/board-writes"
import { locateCard, moveListsOf } from "@/lib/board/card-lookup"
import { labelName } from "@/lib/label-colors"
import { boardHref } from "@/lib/routes"

export function CardRoute() {
  const { workspaceId, boardId, cardId } = useParams<{ workspaceId: string, boardId: string, cardId: string }>()
  return <CardContainer key={cardId} workspaceId={workspaceId} boardId={boardId} cardId={cardId} />
}

function descriptionState(body: ReturnType<typeof useCardBody>): DescriptionState {
  if (body.data !== undefined)
    return { status: "loaded", text: body.data.description }
  if (body.error !== null && !(body.error instanceof SessionEndedError)) {
    return {
      status: "failed",
      retry: () => void body.refetch(),
    }
  }
  return { status: "loading" }
}

function CardContainer({ workspaceId, boardId, cardId }: Readonly<{ workspaceId: string, boardId: string, cardId: string }>) {
  const router = useRouter()
  const cardHistory = useCardHistory()
  const [openedFromBoard] = useState(() => cardHistory.openedFromBoard(cardId))
  const [open, setOpen] = useState(true)
  const { board } = useBoard(boardId)
  const { ability } = useBoardAbility(boardId)
  const located = board && locateCard(board.lists, cardId)
  const body = useCardBody(cardId, located !== undefined)
  const archivedCard = useArchivedCard(cardId, board !== undefined && located === undefined, board?.labels ?? [])
  const listOnBoard = board?.lists.find(list => list.id === archivedCard.data?.listId)?.name
  const archivedList = useListNameOnBoard(boardId, archivedCard.data && listOnBoard === undefined
    ? archivedCard.data.listId
    : undefined)
  const archivedListName = listOnBoard ?? archivedList.data ?? undefined
  const archived = located === undefined && archivedCard.data && archivedListName !== undefined
    ? { card: archivedCard.data.card, listName: archivedListName }
    : undefined
  const restore = useRestoreArchivedCard(boardId, cardId)
  const remove = useDeleteArchivedCard(boardId, cardId)
  const writesFor = useCardWrites(boardId, cardId)

  if (!board || (located === undefined && (archivedCard.isPending || archivedList.isLoading)))
    return null

  const missing = located === undefined || isMissingOrHidden(body.error)
  const card = missing
    ? archived?.card
    : located.card

  return (
    <CardDetail
      open={open}
      card={card}
      {...(archived && ability && {
        archived: {
          listName: archived.listName,
          ...(ability.can("archive", "Card") && {
            onRestore: () => restore.mutate(archived.card.title),
          }),
          restoring: restore.isPending,
          ...(ability.can("delete", "Card") && {
            onDelete: () => remove.mutate(archived.card.title, {
              onSuccess: () => setOpen(false),
            }),
          }),
          deleting: remove.isPending,
          error: barError(restore.error, `Couldn't restore ${archived.card.title}.`)
            ?? barError(remove.error, `Couldn't delete ${archived.card.title}.`),
        },
      })}
      description={descriptionState(body)}
      checklists={body.data?.checklists ?? []}
      placement={located?.placement}
      lists={moveListsOf(board.lists)}
      boardLabels={board.labels}
      {...(located && !missing && ability && writesFor(board, located.card, ability))}
      onOpenChange={setOpen}
      onClosed={() => {
        if (openedFromBoard)
          router.back()
        else
          router.replace(boardHref(workspaceId, boardId))
      }}
      finalFocus={() => cardOpenButton(cardId)}
    />
  )
}

function barError(error: Error | null, fallback: string): string | undefined {
  return error === null
    ? undefined
    : writeFailureMessage(error, fallback, [400, 403, 409])
}

async function labelWrite(write: Promise<unknown>) {
  try {
    await write
    return { status: "saved" } as const
  }
  catch (error) {
    const refusal = duplicateLabelRefusal(error)
    return refusal === undefined
      ? { status: "failed" } as const
      : { status: "refused", ...refusal } as const
  }
}

function useCardWrites(boardId: string, cardId: string) {
  const timeZone = useQuery({
    ...profileQueries.me(),
    select: profile => profile.timeZone,
  }).data ?? "UTC"
  const updateCard = useUpdateCard(boardId, cardId)
  const toggleLabel = useToggleCardLabel(boardId, cardId)
  const moveCard = useMoveCard(boardId)
  const createLabel = useCreateLabel(boardId)
  const renameLabel = useRenameLabel(boardId)
  const deleteLabel = useDeleteLabel(boardId)
  const checklistEdits = useChecklistEdits(boardId, cardId)
  const toastManager = useToastManager()

  return (board: BoardData, card: BoardCardData, ability: AppAbility): CardEdits => {
    const cardTitle = card.title
    const listName = (listId: string) => board.lists.find(list => list.id === listId)?.name ?? ""
    const describe = ({ listId, index, total }: Placement) => `${listName(listId)}, position ${index + 1} of ${total}`
    const boardLabelName = (labelId: string) => {
      const label = board.labels.find(item => item.id === labelId)
      return label
        ? labelName(label)
        : ""
    }

    function move(listId: string, index: number) {
      moveCard({
        cardId,
        title: cardTitle,
        listId,
        listName: listName(listId),
        index,
      })
    }

    const labelEdits: LabelEdits = {
      onCreate: async ({ name, color }) => labelWrite(createLabel.mutateAsync({
        name,
        color: color === undefined
          ? null
          : toWireColor(color),
      })),
      onRename: async (labelId, name) => labelWrite(renameLabel.mutateAsync({
        labelId,
        from: boardLabelName(labelId),
        name,
      })),
      onDelete: (labelId) => {
        deleteLabel.mutate({
          labelId,
          name: boardLabelName(labelId),
        })
      },
    }

    const editsCard = ability.can("update", "Card")
    const editsLabels = (["create", "update", "delete"] as const).every(action => ability.can(action, "Label"))
    const editsChecklists = (["create", "update", "delete", "move"] as const).every(action => ability.can(action, "Checklist"))

    return {
      ...(editsCard && {
        onRename: (title: string) => updateCard({
          edit: { title },
          cardTitle,
        }),
        onDescriptionChange: (description: string) => updateCard({
          edit: { description },
          cardTitle,
        }),
        onDueChange: (date: CalendarDay | undefined) => updateCard({
          edit: {
            dueDate: date === undefined
              ? null
              : toWireDueDate(date, timeZone),
          },
          cardTitle,
        }),
        onDueCompleteChange: (isDueComplete: boolean) => updateCard({
          edit: { isDueComplete },
          cardTitle,
        }),
        onToggleLabel: (label: BoardLabel, on: boolean) => toggleLabel({
          labelId: label.id,
          labelName: labelName(label),
          on,
          cardTitle,
        }),
        ...(editsLabels && { labelEdits }),
      }),
      ...(editsChecklists && { checklistEdits }),
      ...(ability.can("move", "Card") && {
        onMove: ((_card, from, to) => {
          const total = to.listId === from.listId
            ? from.total
            : (board.lists.find(list => list.id === to.listId)?.cards.length ?? 0) + 1
          move(to.listId, to.index)
          const toastId = toastManager.add({
            title: `Moved ${cardTitle} to ${describe({ ...to, total })}.`,
            actionProps: {
              children: "Undo",
              onClick() {
                toastManager.close(toastId)
                move(from.listId, from.index)
                document.querySelector<HTMLElement>("[data-slot=dialog-content]")?.focus()
              },
            },
          })
        }) satisfies CardEdits["onMove"],
      }),
    }
  }
}

function useChecklistEdits(boardId: string, cardId: string): ChecklistEdits {
  const setArchived = useSetChecklistArchived(boardId, cardId)
  return {
    onCreate: useCreateChecklist(boardId, cardId),
    onRename: useRenameChecklist(boardId, cardId),
    onMove: useMoveChecklist(boardId, cardId),
    onArchive: checklistId => setArchived(checklistId, true),
    onRestore: checklistId => setArchived(checklistId, false),
    onDelete: useDeleteChecklist(boardId, cardId),
    onCreateItem: useCreateCheckItem(boardId, cardId),
    onToggleItem: useToggleCheckItem(boardId, cardId),
    onRenameItem: useRenameCheckItem(boardId, cardId),
    onMoveItem: useMoveCheckItem(boardId, cardId),
    onDeleteItem: useDeleteCheckItem(boardId, cardId),
  }
}
