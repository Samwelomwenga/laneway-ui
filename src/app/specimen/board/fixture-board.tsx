"use client"

import type { LabelColor } from "@/lib/label-colors"
import type { BoardRole } from "@/lib/members"
import type { BoardCardData, BoardLabel, BoardListData, CardEdits, CheckItem, Viewer } from "@/types/board"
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
import { cardOpenButton } from "@/components/board/move-motion"
import { CardDetail } from "@/components/card-detail/card-detail"
import { SidebarProvider } from "@/components/ui/sidebar"
import { locateCard, moveListsOf } from "@/lib/board/card-lookup"
import { moveItem } from "@/lib/board/placement"
import { toCalendarDay, withCheckItemCounts, withDueComplete, withDueDate } from "@/lib/card-fields"
import { mayEditBoard } from "@/lib/members"

type CardsByList = Record<string, BoardCardData[]>

const cardId = (card: BoardCardData) => card.id

function cardsByList(lists: BoardListData[]): CardsByList {
  return Object.fromEntries(lists.map(list => [list.id, list.cards]))
}

function mapCards(lists: BoardListData[], change: (cards: CardsByList) => CardsByList) {
  const next = change(cardsByList(lists))
  return lists.map(list => ({ ...list, cards: next[list.id] ?? [] }))
}

function changeEveryCard(lists: BoardListData[], change: (card: BoardCardData) => BoardCardData) {
  return lists.map(list => ({
    ...list,
    cards: list.cards.map(change),
  }))
}

function changeCard(lists: BoardListData[], id: string, change: (card: BoardCardData) => BoardCardData) {
  return changeEveryCard(lists, card => card.id === id
    ? change(card)
    : card)
}

function newLabel(name: string, color: LabelColor | undefined): BoardLabel {
  const id = crypto.randomUUID()
  if (name !== "")
    return { id, name, color }
  if (color === undefined)
    throw new Error("A label needs a name or a color")
  return { id, color }
}

export function FixtureBoard({ viewer, initialLists = FIXTURE_LISTS }: Readonly<{ viewer: Viewer, initialLists?: BoardListData[] }>) {
  const [lists, setLists] = useState(initialLists)
  const [labels, setLabels] = useState(FIXTURE_LABELS)
  const [checkItems, setCheckItems] = useState(FIXTURE_CHECK_ITEMS)
  const [descriptions, setDescriptions] = useState<Record<string, string>>({})
  const [members, setMembers] = useState(FIXTURE_MEMBERS)
  const [openCardId, setOpenCardId] = useState<string>()
  const [detailOpen, setDetailOpen] = useState(false)
  const editable = mayEditBoard(viewer)

  const located = openCardId === undefined
    ? undefined
    : locateCard(lists, openCardId)

  function changeCheckItems(id: string, items: CheckItem[]) {
    setCheckItems(current => ({ ...current, [id]: items }))
    setLists(current => changeCard(current, id, card => withCheckItemCounts(card, items)))
  }

  function moveCard(id: string, to: { listId: string, index: number }) {
    setLists(current => mapCards(current, cards => moveItem(cards, cardId, id, to.listId, to.index)))
  }

  function relabel(label: BoardLabel) {
    setLabels(current => current.map(item => item.id === label.id
      ? label
      : item))
    setLists(current => changeEveryCard(current, card => ({
      ...card,
      labels: card.labels?.map(item => item.id === label.id
        ? label
        : item),
    })))
  }

  function deleteLabel(labelId: string) {
    setLabels(current => current.filter(item => item.id !== labelId))
    setLists(current => changeEveryCard(current, card => ({
      ...card,
      labels: card.labels?.filter(item => item.id !== labelId),
    })))
  }

  function cardEdits(id: string): CardEdits {
    const change = (edit: (card: BoardCardData) => BoardCardData) => setLists(current => changeCard(current, id, edit))
    return {
      onRename: title => change(card => ({ ...card, title })),
      onDescriptionChange: (description) => {
        setDescriptions(current => ({ ...current, [id]: description }))
        change(card => ({ ...card, hasDescription: description !== "" }))
      },
      onDueChange: date => change(card => withDueDate(card, date, toCalendarDay(new Date()))),
      onDueCompleteChange: complete => change(card => withDueComplete(card, complete, toCalendarDay(new Date()))),
      onToggleLabel: (label, on) => change(card => ({
        ...card,
        labels: on
          ? [
              ...(card.labels ?? []),
              label,
            ]
          : card.labels?.filter(item => item.id !== label.id),
      })),
      labelEdits: {
        onCreate: async ({ name, color }) => {
          setLabels(current => [
            ...current,
            newLabel(name, color),
          ])
          return { status: "saved" }
        },
        onRename: async (labelId, name) => {
          const label = labels.find(item => item.id === labelId)
          if (label) {
            relabel(name === "" && label.color
              ? { id: labelId, color: label.color }
              : { ...label, name })
          }
          return { status: "saved" }
        },
        onDelete: deleteLabel,
      },
      onCheckItemsChange: items => changeCheckItems(id, items),
      onMove: (card, _from, to) => moveCard(card.id, to),
    }
  }

  function changeRole(memberId: string, role: BoardRole) {
    setMembers(current => current.map(member => member.id === memberId
      ? { ...member, role }
      : member))
  }

  const writes = editable
    ? {
        onMoveCard: moveCard,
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
        onOpenCard={(id) => {
          setOpenCardId(id)
          setDetailOpen(true)
        }}
        viewer={viewer}
        members={members}
        onChangeRole={viewer.role === "admin"
          ? changeRole
          : undefined}
        {...writes}
      />
      {openCardId !== undefined && (
        <CardDetail
          open={detailOpen}
          card={located?.card}
          description={{ status: "loaded", text: descriptions[openCardId] ?? "" }}
          checkItems={checkItems[openCardId] ?? []}
          placement={located?.placement}
          lists={moveListsOf(lists)}
          boardLabels={labels}
          {...(editable && cardEdits(openCardId))}
          onOpenChange={setDetailOpen}
          onClosed={() => setOpenCardId(undefined)}
          finalFocus={() => cardOpenButton(openCardId)}
        />
      )}
    </SidebarProvider>
  )
}
