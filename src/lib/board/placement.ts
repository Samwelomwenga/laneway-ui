import type { Anchor } from "@/types/api/placement"

export type Placement = { listId: string, index: number, total: number }

type ItemsByList<T> = Record<string, T[]>

export function findPlacement<T>(itemsByList: ItemsByList<T>, getId: (item: T) => string, itemId: string): Placement | undefined {
  for (const [listId, items] of Object.entries(itemsByList)) {
    const index = items.findIndex(item => getId(item) === itemId)
    if (index !== -1)
      return { listId, index, total: items.length }
  }
  return undefined
}

export function moveItem<T>(
  itemsByList: ItemsByList<T>,
  getId: (item: T) => string,
  itemId: string,
  toListId: string,
  toIndex: number,
): ItemsByList<T> {
  const from = findPlacement(itemsByList, getId, itemId)
  const item = from && itemsByList[from.listId]?.[from.index]
  if (!from || item === undefined)
    return itemsByList
  const next = { ...itemsByList, [from.listId]: itemsByList[from.listId]?.toSpliced(from.index, 1) ?? [] }
  const target = next[toListId]?.toSpliced(toIndex, 0, item) ?? [item]
  return { ...next, [toListId]: target }
}

/**
 * Where a dragged card lands if dropped on `overId`, read from the lists as
 * they were before the kanban applied that move. It mirrors the kanban's own
 * live preview: a card over another list goes in front of the card it is over,
 * or to the end when it is over the list itself.
 */
export function landingPlacement<T>(
  itemsByList: ItemsByList<T>,
  getId: (item: T) => string,
  activeId: string,
  overId: string | undefined,
): Placement | undefined {
  const from = findPlacement(itemsByList, getId, activeId)
  if (!from || overId === undefined || overId === activeId)
    return from

  const overList = itemsByList[overId]
  if (overList) {
    if (overId === from.listId)
      return from
    const total = overList.length + 1
    return { listId: overId, index: total - 1, total }
  }

  const to = findPlacement(itemsByList, getId, overId)
  if (!to)
    return from
  if (to.listId === from.listId)
    return { ...to, total: from.total }
  return { ...to, total: to.total + 1 }
}

export const POSITION_GAP = 65536

type Positioned = { position: number }

type Placed = Positioned & { createdAt: string, id: string }

type Pending = { pending?: true }

type Sibling = Pending & { id: string }

const isSettled = (sibling: Pending) => sibling.pending !== true

/** laneway-api's `InSortOrder`. Array order isn't trusted, because a refetch can land while a move is in flight. */
export function inOrder<T extends Placed>(items: readonly T[]): T[] {
  return items.toSorted((a, b) =>
    a.position - b.position
    || Date.parse(a.createdAt) - Date.parse(b.createdAt)
    || a.id.localeCompare(b.id))
}

/** The server's rules from `Placements.cs`: half the first position at the top, a gap past the last, the midpoint between. */
export function estimatePosition(siblings: readonly Positioned[], index: number): number {
  const above = siblings[index - 1]
  const below = siblings[index]
  if (above && below)
    return above.position + (below.position - above.position) / 2
  if (above)
    return above.position + POSITION_GAP
  if (below)
    return below.position / 2
  return POSITION_GAP
}

/** The server respreads a list when a gap runs out, so a reply outside the cached neighbours means every cached position is stale. */
export function wasRenumbered(siblings: readonly (Positioned & Pending)[], index: number, position: number): boolean {
  const above = siblings.slice(0, index).findLast(isSettled)?.position ?? 0
  const below = siblings.slice(index).find(isSettled)?.position ?? Infinity
  return !(above < position && position < below)
}

/** `siblings` leaves out the moving item. A pending item has no server id, so it can't be an anchor. */
export function anchorFor(siblings: readonly Sibling[], index: number): Anchor {
  const above = siblings.slice(0, index).findLast(isSettled)
  if (above)
    return { after: above.id }
  if (siblings.some(isSettled))
    return { position: "top" }
  return {}
}
