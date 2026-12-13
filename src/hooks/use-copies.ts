import type { CardCopy } from "@/lib/board-schemas"
import type { Card } from "@/types/api/card"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { invalidateBoardAbilities } from "@/hooks/use-abilities"
import { copyCard } from "@/lib/api/copies"
import { ApiError, isGone } from "@/lib/api/errors"
import { addCard, cardCopyDestination } from "@/lib/board/board-cache"
import { readBoard, refetchBoard, updateBoard } from "@/lib/board/board-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"

export function useCopyCard(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return useMutation<Card, Error, CardCopy>({
    scope: { id: `card:${cardId}` },
    mutationFn: async ({ title, listId, index, keep }) => {
      const { siblings, index: at } = cardCopyDestination(readBoard(queryClient, boardId), listId, index)
      return copyCard(cardId, {
        listId,
        ...anchorFor(siblings, at),
        ...(title !== "" && { title }),
        keep,
      })
    },
    meta: {
      lostChange: () => "Copy the card",
    },
    onSuccess: (card, { listId, index }) => {
      const { siblings, index: at } = cardCopyDestination(readBoard(queryClient, boardId), listId, index)
      if (card.listId !== listId || wasRenumbered(siblings, at, card.position))
        refetchBoard(queryClient, boardId)
      updateBoard(queryClient, boardId, view => addCard(view, card))
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403)
        invalidateBoardAbilities(queryClient, boardId)
      if (isGone(error)) {
        toastManager.add({ title: error.message, type: "error" })
        refetchBoard(queryClient, boardId)
      }
    },
  })
}
