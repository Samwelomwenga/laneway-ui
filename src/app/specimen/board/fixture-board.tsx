"use client"

import type { FixtureViewer } from "@/app/specimen/board/fixture"
import type { LabelColor } from "@/lib/label-colors"
import type { BoardRole } from "@/lib/members"
import type { BoardCardData, BoardLabel, BoardListData, BoardMember, CardEdits, ChecklistData, ChecklistEdits, MemberEdits } from "@/types/board"
import type { ConversationView } from "@/types/conversation"
import { useState } from "react"
import {
  FIXTURE_BOARD_ID,
  FIXTURE_BOARDS,
  FIXTURE_CHECKLISTS,
  FIXTURE_LABELS,
  FIXTURE_LISTS,
  FIXTURE_MEMBERS,
} from "@/app/specimen/board/fixture"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { BoardsGroup } from "@/components/app-shell/boards-group"
import { BoardScreen } from "@/components/board/board-screen"
import { cardOpenButton } from "@/components/board/move-motion"
import { CardDetail } from "@/components/card-detail/card-detail"
import { ConversationColumn } from "@/components/conversation/conversation-column"
import { SidebarProvider } from "@/components/ui/sidebar"
import { toAbility } from "@/lib/abilities"
import { locateCard, moveListsOf } from "@/lib/board/card-lookup"
import { moveItem } from "@/lib/board/placement"
import { toCalendarDay, withCheckItemCounts, withDueComplete, withDueDate } from "@/lib/card-fields"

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

export function FixtureBoard({ viewer, initialLists = FIXTURE_LISTS }: Readonly<{ viewer: FixtureViewer, initialLists?: BoardListData[] }>) {
  const [lists, setLists] = useState(initialLists)
  const [labels, setLabels] = useState(FIXTURE_LABELS)
  const [checklists, setChecklists] = useState(FIXTURE_CHECKLISTS)
  const [descriptions, setDescriptions] = useState<Record<string, string>>({})
  const [members, setMembers] = useState(FIXTURE_MEMBERS)
  const [openCardId, setOpenCardId] = useState<string>()
  const [detailOpen, setDetailOpen] = useState(false)
  const [conversationView, setConversationView] = useState<ConversationView>("comments")
  const [panel, setPanel] = useState<string | null>(null)
  const ability = toAbility(viewer.rules)
  const editable = ability.can("update", "Card")

  const located = openCardId === undefined
    ? undefined
    : locateCard(lists, openCardId)

  function changeChecklists(id: string, update: (checklists: ChecklistData[]) => ChecklistData[]) {
    const next = update(checklists[id] ?? [])
    setChecklists(current => ({ ...current, [id]: next }))
    setLists(current => changeCard(current, id, card => withCheckItemCounts(card, next)))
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
      checklistEdits: fixtureChecklistEdits(update => changeChecklists(id, update)),
      onMove: (card, _from, to) => moveCard(card.id, to),
    }
  }

  const memberEdits: MemberEdits | undefined = ability.can("update", "BoardMember")
    ? {
        onChangeRole: async ({ id }: BoardMember, role: BoardRole) => {
          setMembers(current => current.map(member => member.id === id
            ? { ...member, role }
            : member))
          return { status: "saved" } as const
        },
        onRemove: async ({ id }: BoardMember) => {
          setMembers(current => current.filter(member => member.id !== id))
          return { status: "saved" } as const
        },
      }
    : undefined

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
        observerNote={viewer.role === "None" || viewer.role === "Observer"
          ? ability.relevantRuleFor("update", "Card")?.reason
          : undefined}
        members={members}
        memberEdits={memberEdits}
        panel={panel}
        onPanelChange={setPanel}
        {...writes}
      />
      {openCardId !== undefined && (
        <CardDetail
          open={detailOpen}
          card={located?.card}
          description={{ status: "loaded", text: descriptions[openCardId] ?? "" }}
          checklists={checklists[openCardId] ?? []}
          attachments={[]}
          placement={located?.placement}
          lists={moveListsOf(lists)}
          boardLabels={labels}
          conversation={<ConversationColumn state={{ status: "loaded", entries: [], loadingEarlier: false }} view={conversationView} onViewChange={setConversationView} composer={{ kind: "none" }} timeZone="UTC" now={new Date(0)} />}
          {...(editable && cardEdits(openCardId))}
          onOpenChange={setDetailOpen}
          onClosed={() => setOpenCardId(undefined)}
          finalFocus={() => cardOpenButton(openCardId)}
        />
      )}
    </SidebarProvider>
  )
}

function checkItemId(item: ChecklistData["items"][number]) {
  return item.id
}

type ChecklistsUpdate = (update: (checklists: ChecklistData[]) => ChecklistData[]) => void

function fixtureChecklistEdits(change: ChecklistsUpdate): ChecklistEdits {
  const mapChecklist = (checklistId: string, edit: (checklist: ChecklistData) => ChecklistData) =>
    change(current => current.map(checklist => checklist.id === checklistId
      ? edit(checklist)
      : checklist))
  const mapItems = (edit: (items: ChecklistData["items"]) => ChecklistData["items"]) =>
    change(current => current.map(checklist => ({
      ...checklist,
      items: edit(checklist.items),
    })))
  const moveOpen = (checklistId: string, index: number) => change((current) => {
    const open = current.filter(checklist => !checklist.archived)
    const moving = open.find(checklist => checklist.id === checklistId)
    if (!moving)
      return current
    return [
      ...open.filter(checklist => checklist.id !== checklistId).toSpliced(index, 0, moving),
      ...current.filter(checklist => checklist.archived),
    ]
  })

  return {
    onCreate: name => change(current => [
      ...current,
      {
        id: crypto.randomUUID(),
        name,
        archived: false,
        items: [],
      },
    ]),
    onRename: (checklistId, name) => mapChecklist(checklistId, checklist => ({ ...checklist, name })),
    onMove: moveOpen,
    onArchive: checklistId => mapChecklist(checklistId, checklist => ({ ...checklist, archived: true })),
    onRestore: checklistId => mapChecklist(checklistId, checklist => ({ ...checklist, archived: false })),
    onDelete: checklistId => change(current => current.filter(checklist => checklist.id !== checklistId)),
    onCreateItem: (checklistId, name) => mapChecklist(checklistId, checklist => ({
      ...checklist,
      items: [
        ...checklist.items,
        {
          id: crypto.randomUUID(),
          name,
          checked: false,
        },
      ],
    })),
    onToggleItem: (itemId, checked) => mapItems(items => items.map(item => item.id === itemId
      ? { ...item, checked }
      : item)),
    onRenameItem: (itemId, name) => mapItems(items => items.map(item => item.id === itemId
      ? { ...item, name }
      : item)),
    onMoveItem: (itemId, checklistId, index) => change((current) => {
      const moved = moveItem(
        Object.fromEntries(current.map(checklist => [checklist.id, checklist.items])),
        checkItemId,
        itemId,
        checklistId,
        index,
      )
      return current.map(checklist => ({ ...checklist, items: moved[checklist.id] ?? [] }))
    }),
    onDeleteItem: itemId => mapItems(items => items.filter(item => item.id !== itemId)),
  }
}
