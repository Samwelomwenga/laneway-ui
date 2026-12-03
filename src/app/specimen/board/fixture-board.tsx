"use client"

import type { BoardRole } from "@/lib/members"
import type { BoardCardData, BoardListData, CheckItem, Viewer } from "@/types/board"
import { useState } from "react"
import {
  FIXTURE_BOARD_ID,
  FIXTURE_BOARDS,
  FIXTURE_CHECK_ITEMS,
  FIXTURE_LABELS,
  FIXTURE_LISTS,
  FIXTURE_MEMBERS,
} from "@/app/specimen/board/fixture"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { BoardsGroup } from "@/components/app-shell/boards-group"
import { BoardScreen } from "@/components/board/board-screen"
import { SidebarProvider } from "@/components/ui/sidebar"
import { moveItem } from "@/lib/board/placement"
import { withCheckItemCounts } from "@/lib/card-fields"
import { mayEditBoard } from "@/lib/members"

const cardId = (card: BoardCardData) => card.id

function mapCards(lists: BoardListData[], change: (cards: Record<string, BoardCardData[]>) => Record<string, BoardCardData[]>) {
  const next = change(Object.fromEntries(lists.map(list => [list.id, list.cards])))
  return lists.map(list => ({ ...list, cards: next[list.id] ?? [] }))
}

function replaceCard(lists: BoardListData[], next: BoardCardData) {
  return lists.map(list => ({
    ...list,
    cards: list.cards.map(card => card.id === next.id
      ? next
      : card),
  }))
}

export function FixtureBoard({ viewer, initialLists = FIXTURE_LISTS }: Readonly<{ viewer: Viewer, initialLists?: BoardListData[] }>) {
  const [lists, setLists] = useState(initialLists)
  const [checkItems, setCheckItems] = useState(FIXTURE_CHECK_ITEMS)
  const [members, setMembers] = useState(FIXTURE_MEMBERS)

  function changeCheckItems(id: string, items: CheckItem[]) {
    setCheckItems(current => ({ ...current, [id]: items }))
    setLists((current) => {
      const card = current.flatMap(list => list.cards).find(item => item.id === id)
      return card
        ? replaceCard(current, withCheckItemCounts(card, items))
        : current
    })
  }

  function changeRole(memberId: string, role: BoardRole) {
    setMembers(current => current.map(member => member.id === memberId
      ? { ...member, role }
      : member))
  }

  const writes = mayEditBoard(viewer)
    ? {
        onMoveCard: (id: string, to: { listId: string, index: number }) =>
          setLists(current => mapCards(current, cards => moveItem(cards, cardId, id, to.listId, to.index))),
        onMoveList: (id: string, index: number) => setLists((current) => {
          const from = current.findIndex(list => list.id === id)
          const list = current[from]
          return list
            ? current.toSpliced(from, 1).toSpliced(index, 0, list)
            : current
        }),
        onAddCard: (listId: string, title: string) => setLists(current => current.map(list => list.id === listId
          ? {
              ...list,
              cards: [
                ...list.cards,
                {
                  id: crypto.randomUUID(),
                  title,
                },
              ],
            }
          : list)),
        onAddList: (name: string) => setLists(current => [
          ...current,
          {
            id: crypto.randomUUID(),
            name,
            cards: [],
          },
        ]),
        onUpdateCard: (card: BoardCardData) => setLists(current => replaceCard(current, card)),
        onChangeCheckItems: changeCheckItems,
      }
    : {}

  return (
    <SidebarProvider>
      <AppSidebar>
        <BoardsGroup boards={FIXTURE_BOARDS} currentBoardId={FIXTURE_BOARD_ID} />
      </AppSidebar>
      <BoardScreen
        name="Fixture board"
        lists={lists}
        labels={FIXTURE_LABELS}
        cardDetails={checkItems}
        viewer={viewer}
        members={members}
        onChangeRole={viewer.role === "admin"
          ? changeRole
          : undefined}
        {...writes}
      />
    </SidebarProvider>
  )
}
