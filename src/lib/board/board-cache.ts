import type { Card } from "@/types/api/card"
import type { List } from "@/types/api/list"
import type { CachedBoardView, CachedCard, CachedList } from "@/types/board"

const POSITION_GAP = 65536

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

export function settleCard(view: CachedBoardView, pendingId: string, { description, ...card }: Card): CachedBoardView {
  return mapLists(view, (list) => {
    const others = list.cards.filter(item => item.id !== pendingId)
    const add = list.id === card.listId && !others.some(item => item.id === card.id)
    return {
      ...list,
      cards: add
        ? [
            ...others,
            { ...card, hasDescription: description !== "" },
          ]
        : others,
    }
  })
}

export function removeCard(view: CachedBoardView, cardId: string): CachedBoardView {
  return mapLists(view, list => ({
    ...list,
    cards: list.cards.filter(card => card.id !== cardId),
  }))
}
