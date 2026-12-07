import type { QueryClient } from "@tanstack/react-query"
import type { BoardSnapshot, CachedCardView } from "@/types/board"
import { patchCard } from "@/lib/board/board-cache"
import { patchBoard, restoreBoard } from "@/lib/board/board-writes"
import { tallyCheckItems } from "@/lib/board/card-cache"
import { cardKeys } from "@/lib/queries/keys"

export type ChecklistSnapshot = BoardSnapshot & { previousCard: CachedCardView | undefined }

export type CardChange = (view: CachedCardView) => CachedCardView

export function readCard(queryClient: QueryClient, cardId: string): CachedCardView | undefined {
  return queryClient.getQueryData<CachedCardView>(cardKeys.detail(cardId))
}

export function updateCard(queryClient: QueryClient, cardId: string, change: CardChange): void {
  queryClient.setQueryData<CachedCardView>(cardKeys.detail(cardId), view => view && change(view))
}

export function refetchCard(queryClient: QueryClient, cardId: string): void {
  void queryClient.invalidateQueries({
    queryKey: cardKeys.detail(cardId),
  })
}

export async function patchChecklistsAndCounts(queryClient: QueryClient, boardId: string, cardId: string, change: CardChange): Promise<ChecklistSnapshot> {
  await queryClient.cancelQueries({
    queryKey: cardKeys.detail(cardId),
  })
  const previousCard = readCard(queryClient, cardId)
  const next = previousCard && change(previousCard)
  if (next)
    queryClient.setQueryData(cardKeys.detail(cardId), next)
  const board = await patchBoard(queryClient, boardId, view => next
    ? patchCard(view, cardId, tallyCheckItems(next))
    : view)
  return { ...board, previousCard }
}

export function restoreChecklists(queryClient: QueryClient, boardId: string, cardId: string, snapshot: ChecklistSnapshot | undefined): void {
  restoreBoard(queryClient, boardId, snapshot)
  if (snapshot?.previousCard !== undefined)
    queryClient.setQueryData(cardKeys.detail(cardId), snapshot.previousCard)
  refetchCard(queryClient, cardId)
}
