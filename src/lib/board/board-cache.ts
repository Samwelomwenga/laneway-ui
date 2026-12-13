import type { Card } from "@/types/api/card"
import type { Label } from "@/types/api/label"
import type { List } from "@/types/api/list"
import type { CachedBoardView, CachedCard, CachedList, CardFields } from "@/types/board"
import { estimatePosition, inOrder, POSITION_GAP } from "@/lib/board/placement"

function bottomPosition(items: readonly { position: number }[]): number {
  return items.reduce((highest, item) => Math.max(highest, item.position), 0) + POSITION_GAP
}

function mapLists(view: CachedBoardView, change: (list: CachedList) => CachedList): CachedBoardView {
  return {
    ...view,
    lists: view.lists.map(change),
  }
}

export function addPendingList(view: CachedBoardView, id: string, name: string): CachedBoardView {
  const list: CachedList = {
    id,
    name,
    position: bottomPosition(view.lists),
    boardId: view.id,
    color: null,
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    createdBy: "",
    updatedBy: null,
    cards: [],
    pending: true,
  }
  return {
    ...view,
    lists: [...view.lists, list],
  }
}

export function settleList(view: CachedBoardView, pendingId: string, list: List): CachedBoardView {
  const others = view.lists.filter(item => item.id !== pendingId)
  return {
    ...view,
    lists: others.some(item => item.id === list.id)
      ? others
      : [
          ...others,
          { ...list, cards: [] },
        ],
  }
}

export function removeList(view: CachedBoardView, listId: string): CachedBoardView {
  return {
    ...view,
    lists: view.lists.filter(list => list.id !== listId),
  }
}

export function renameList(view: CachedBoardView, listId: string, name: string): CachedBoardView {
  return mapLists(view, list => list.id === listId
    ? { ...list, name }
    : list)
}

export function addPendingCard(view: CachedBoardView, listId: string, id: string, title: string): CachedBoardView {
  return mapLists(view, (list) => {
    if (list.id !== listId)
      return list
    const card: CachedCard = {
      id,
      title,
      hasDescription: false,
      dueDate: null,
      position: bottomPosition(list.cards),
      listId,
      isDueComplete: false,
      startDate: null,
      dueReminderMinutes: null,
      isArchived: false,
      labelIds: [],
      checkItemCount: 0,
      checkedItemCount: 0,
      attachmentCount: 0,
      commentCount: 0,
      cover: null,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      createdBy: "",
      updatedBy: null,
      pending: true,
    }
    return {
      ...list,
      cards: [...list.cards, card],
    }
  })
}

export function addCard(view: CachedBoardView, { description, ...card }: Card): CachedBoardView {
  return mapLists(view, list => list.id === card.listId && !list.cards.some(item => item.id === card.id)
    ? {
        ...list,
        cards: [
          ...list.cards,
          { ...card, hasDescription: description !== "" },
        ],
      }
    : list)
}

export function settleCard(view: CachedBoardView, pendingId: string, card: Card): CachedBoardView {
  return addCard(removeCard(view, pendingId), card)
}

export function removeCard(view: CachedBoardView, cardId: string): CachedBoardView {
  return mapLists(view, list => ({
    ...list,
    cards: list.cards.filter(card => card.id !== cardId),
  }))
}

type Slot<T> = { siblings: T[], index: number }

function slotOf<T extends CachedCard | CachedList>(items: readonly T[], id: string): Slot<T> | undefined {
  const sorted = inOrder(items)
  const index = sorted.findIndex(item => item.id === id)
  if (index === -1)
    return undefined
  return {
    siblings: sorted.toSpliced(index, 1),
    index,
  }
}

/** Where the card sits in the cache now, with its neighbours. A later move's patch may have moved it since the request went out. */
export function cardSlot(view: CachedBoardView | undefined, cardId: string): (Slot<CachedCard> & { list: CachedList }) | undefined {
  for (const list of view?.lists ?? []) {
    const slot = slotOf(list.cards, cardId)
    if (slot)
      return { ...slot, list }
  }
  return undefined
}

export function listSlot(view: CachedBoardView | undefined, listId: string): Slot<CachedList> | undefined {
  return view && slotOf(view.lists, listId)
}

function destination<T extends CachedCard | CachedList>(items: readonly T[], movingId: string, requestedIndex: number): Slot<T> {
  const siblings = inOrder(items).filter(item => item.id !== movingId)
  return {
    siblings,
    index: Math.min(requestedIndex, siblings.length),
  }
}

export function cardDestination(view: CachedBoardView | undefined, cardId: string, listId: string, requestedIndex: number): Slot<CachedCard> {
  return destination(view?.lists.find(list => list.id === listId)?.cards ?? [], cardId, requestedIndex)
}

export function cardCopyDestination(view: CachedBoardView | undefined, listId: string, requestedIndex: number): Slot<CachedCard> {
  const cards = inOrder(view?.lists.find(list => list.id === listId)?.cards ?? [])
  return {
    siblings: cards,
    index: Math.min(requestedIndex, cards.length),
  }
}

export function listDestination(view: CachedBoardView | undefined, listId: string, requestedIndex: number): Slot<CachedList> {
  return destination(view?.lists ?? [], listId, requestedIndex)
}

export function relocateCard(view: CachedBoardView, cardId: string, listId: string, index: number): CachedBoardView {
  const card = cardSlot(view, cardId)?.list.cards.find(item => item.id === cardId)
  if (!card)
    return view
  return mapLists(view, (list) => {
    const others = list.cards.filter(item => item.id !== cardId)
    if (list.id !== listId) {
      return others.length === list.cards.length
        ? list
        : { ...list, cards: others }
    }
    const position = estimatePosition(inOrder(others), index)
    return {
      ...list,
      cards: [
        ...others,
        { ...card, listId, position },
      ],
    }
  })
}

export function relocateList(view: CachedBoardView, listId: string, index: number): CachedBoardView {
  const others = view.lists.filter(list => list.id !== listId)
  const list = view.lists.find(item => item.id === listId)
  if (!list)
    return view
  return {
    ...view,
    lists: [
      ...others,
      {
        ...list,
        position: estimatePosition(inOrder(others), index),
      },
    ],
  }
}

export function placeCard(view: CachedBoardView, cardId: string, position: number): CachedBoardView {
  return mapLists(view, list => list.cards.some(card => card.id === cardId)
    ? {
        ...list,
        cards: list.cards.map(card => card.id === cardId
          ? { ...card, position }
          : card),
      }
    : list)
}

export function placeList(view: CachedBoardView, listId: string, position: number): CachedBoardView {
  return mapLists(view, list => list.id === listId
    ? { ...list, position }
    : list)
}

function mapCard(view: CachedBoardView, cardId: string, change: (card: CachedCard) => CachedCard): CachedBoardView {
  return mapLists(view, list => list.cards.some(card => card.id === cardId)
    ? {
        ...list,
        cards: list.cards.map(card => card.id === cardId
          ? change(card)
          : card),
      }
    : list)
}

export function findCard(view: CachedBoardView | undefined, cardId: string): CachedCard | undefined {
  return view?.lists.flatMap(list => list.cards).find(card => card.id === cardId)
}

export function shiftCommentCount(view: CachedBoardView, cardId: string, by: 1 | -1): CachedBoardView {
  return mapCard(view, cardId, card => ({
    ...card,
    commentCount: Math.max(0, card.commentCount + by),
  }))
}

export function patchCard(view: CachedBoardView, cardId: string, fields: CardFields): CachedBoardView {
  return mapCard(view, cardId, card => ({
    ...card,
    ...fields,
  }))
}

type CardEditFields = Pick<Card, "id" | "title" | "description" | "dueDate" | "isDueComplete">

export function settleCardEdit(view: CachedBoardView, { id, title, description, dueDate, isDueComplete }: CardEditFields): CachedBoardView {
  return patchCard(view, id, {
    title,
    hasDescription: description !== "",
    dueDate,
    isDueComplete,
  })
}

export function toggleCardLabel(view: CachedBoardView, cardId: string, labelId: string, on: boolean): CachedBoardView {
  return mapCard(view, cardId, (card) => {
    const others = card.labelIds.filter(id => id !== labelId)
    return {
      ...card,
      labelIds: on
        ? [...others, labelId]
        : others,
    }
  })
}

export function addLabel(view: CachedBoardView, label: Label): CachedBoardView {
  return {
    ...view,
    labels: [
      ...view.labels.filter(item => item.id !== label.id),
      label,
    ],
  }
}

export function replaceLabel(view: CachedBoardView, label: Label): CachedBoardView {
  return {
    ...view,
    labels: view.labels.map(item => item.id === label.id
      ? label
      : item),
  }
}

export function removeLabel(view: CachedBoardView, labelId: string): CachedBoardView {
  return {
    ...mapLists(view, list => ({
      ...list,
      cards: list.cards.map(card => card.labelIds.includes(labelId)
        ? {
            ...card,
            labelIds: card.labelIds.filter(id => id !== labelId),
          }
        : card),
    })),
    labels: view.labels.filter(label => label.id !== labelId),
  }
}
