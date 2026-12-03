import type { Card } from "@/types/api/card"
import type { BoardSnapshot } from "@/types/board"
import { useQueryClient } from "@tanstack/react-query"
import { archiveCard, createCard, moveCard } from "@/lib/api/cards"
import { addPendingCard, cardDestination, cardSlot, placeCard, relocateCard, removeCard, settleCard } from "@/lib/board/board-cache"
import { patchBoard, readBoard, refetchBoard, restoreBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"
import { runScoped } from "@/lib/queries/scoped-mutation"

type NewCardTitle = { title: string }

type CardRef = { cardId: string, title: string }

type CardMoveRequest = CardRef & {
  listId: string
  listName: string
  index: number
  /** Runs just before the cache rolls back, so the board can measure where the card is now and fly it home. */
  onRollback?: () => void
}

type CardMoveContext = BoardSnapshot & { fromListName: string | undefined }

const cardMoveKey = (cardId: string) => ["move", "card", cardId]

export function useMoveCard(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: CardMoveRequest) => {
    runScoped<Card, CardMoveRequest, CardMoveContext>(queryClient, `card:${variables.cardId}`, {
      mutationKey: cardMoveKey(variables.cardId),
      mutationFn: async ({ cardId, listId, index }) => {
        const { siblings, index: at } = cardDestination(readBoard(queryClient, boardId), cardId, listId, index)
        return moveCard(cardId, {
          listId,
          ...anchorFor(siblings, at),
        })
      },
      meta: {
        lostChange: ({ title, listName }: CardMoveRequest) => `Move ${title} to ${listName}`,
      },
      onMutate: async ({ cardId, listId, index }) => {
        const snapshot = await patchBoard(queryClient, boardId, view => relocateCard(view, cardId, listId, index))
        return { ...snapshot, fromListName: cardSlot(snapshot.previous, cardId)?.list.name }
      },
      onSuccess: (card, { cardId }) => {
        if (queryClient.isMutating({
          mutationKey: cardMoveKey(cardId),
        }) > 1) {
          return
        }
        const slot = cardSlot(readBoard(queryClient, boardId), cardId)
        if (!slot)
          return
        if (slot.list.id !== card.listId || wasRenumbered(slot.siblings, slot.index, card.position))
          refetchBoard(queryClient, boardId)
        else
          updateBoard(queryClient, boardId, view => placeCard(view, cardId, card.position))
      },
      onError: (error, { title, onRollback }, context) => {
        onRollback?.()
        restoreBoard(queryClient, boardId, context)
        const where = context?.fromListName === undefined
          ? ""
          : ` It's back in ${context.fromListName}.`
        toastWriteFailure(error, `Couldn't move ${title}.${where}`, [403])
      },
    }, variables)
  }
}

export function useCreateCard(boardId: string) {
  const queryClient = useQueryClient()
  return (listId: string, variables: NewCardTitle) => {
    runScoped<Card, NewCardTitle, { pendingId: string }>(queryClient, `card-create:${listId}`, {
      mutationFn: async ({ title }) => createCard(listId, { title, isDueComplete: false }),
      meta: {
        lostChange: ({ title }: NewCardTitle) => `Add the card ${title}`,
      },
      onMutate: async ({ title }) => {
        const pendingId = `pending-${crypto.randomUUID()}`
        await patchBoard(queryClient, boardId, view => addPendingCard(view, listId, pendingId, title))
        return { pendingId }
      },
      onSuccess: (card, _variables, context) => {
        updateBoard(queryClient, boardId, view => settleCard(view, context.pendingId, card))
      },
      onError: (error, { title }, context) => {
        if (context !== undefined) {
          updateBoard(queryClient, boardId, view => removeCard(view, context.pendingId))
        }
        refetchBoard(queryClient, boardId)
        toastWriteFailure(error, `Couldn't add ${title}.`)
      },
    }, variables)
  }
}

export function useArchiveCard(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: CardRef) => {
    runScoped<void, CardRef, BoardSnapshot>(queryClient, `card:${variables.cardId}`, {
      mutationFn: async ({ cardId }) => archiveCard(cardId),
      meta: {
        lostChange: ({ title }: CardRef) => `Archive the card ${title}`,
      },
      onMutate: async ({ cardId }) => patchBoard(queryClient, boardId, view => removeCard(view, cardId)),
      onError: (error, { title }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, `Couldn't archive ${title}.`)
      },
    }, variables)
  }
}
