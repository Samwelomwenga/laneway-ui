import type { QueryClient } from "@tanstack/react-query"
import type { CachedCardView, CardFields, CardWriteSnapshot } from "@/types/board"
import { patchCard } from "@/lib/board/board-cache"
import { patchBoard, restoreBoard } from "@/lib/board/board-writes"
import { tallyCheckItems } from "@/lib/board/card-cache"
import { cardKeys } from "@/lib/queries/keys"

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

export async function patchCardAndFace(queryClient: QueryClient, boardId: string, cardId: string, change: CardChange, face: (view: CachedCardView) => CardFields): Promise<CardWriteSnapshot> {
  await queryClient.cancelQueries({
    queryKey: cardKeys.detail(cardId),
  })
  const previousCard = readCard(queryClient, cardId)
  const next = previousCard && change(previousCard)
  if (next)
    queryClient.setQueryData(cardKeys.detail(cardId), next)
  const board = await patchBoard(queryClient, boardId, view => next
    ? patchCard(view, cardId, face(next))
    : view)
  return { ...board, previousCard }
}

export async function patchChecklistsAndCounts(queryClient: QueryClient, boardId: string, cardId: string, change: CardChange): Promise<CardWriteSnapshot> {
  return patchCardAndFace(queryClient, boardId, cardId, change, tallyCheckItems)
}

export function restoreCardAndFace(queryClient: QueryClient, boardId: string, cardId: string, snapshot: CardWriteSnapshot | undefined): void {
  restoreBoard(queryClient, boardId, snapshot)
  if (snapshot?.previousCard !== undefined)
    queryClient.setQueryData(cardKeys.detail(cardId), snapshot.previousCard)
  refetchCard(queryClient, cardId)
}
