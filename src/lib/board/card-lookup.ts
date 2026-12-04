import type { MoveList } from "@/components/board/move-card-panel"
import type { Placement } from "@/lib/board/placement"
import type { BoardCardData, BoardListData } from "@/types/board"
import { findPlacement } from "@/lib/board/placement"

export function locateCard(lists: BoardListData[], cardId: string): { card: BoardCardData, placement: Placement } | undefined {
  const cardsByList = Object.fromEntries(lists.map(list => [list.id, list.cards]))
  const placement = findPlacement(cardsByList, card => card.id, cardId)
  if (placement === undefined)
    return undefined
  const card = cardsByList[placement.listId]?.[placement.index]
  return card && { card, placement }
}

export function moveListsOf(lists: BoardListData[]): MoveList[] {
  return lists.map(list => ({ id: list.id, name: list.name, count: list.cards.length }))
}
