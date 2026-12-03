import type { Card } from "@/types/api/card"
import type { BoardSnapshot } from "@/types/board"
import { useQueryClient } from "@tanstack/react-query"
import { archiveCard, createCard } from "@/lib/api/cards"
import { addPendingCard, removeCard, settleCard } from "@/lib/board/board-cache"
import { patchBoard, refetchBoard, restoreBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { runScoped } from "@/lib/queries/scoped-mutation"

type NewCardTitle = { title: string }

type CardRef = { cardId: string, title: string }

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
