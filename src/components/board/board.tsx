"use client"

import type { Announcements, DragStartEvent, DropAnimation, DropAnimationKeyframeResolver, ScreenReaderInstructions } from "@dnd-kit/core"
import type { CardSnapshot } from "@/components/board/move-motion"
import type { Placement } from "@/lib/board/placement"
import type { BoardCardData, BoardListData, BoardListMeta, MoveDestination } from "@/types/board"
import { defaultDropAnimationSideEffects } from "@dnd-kit/core"
import { CSS } from "@dnd-kit/utilities"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AddList, BoardList, BoardListOverlay } from "@/components/board/board-list"
import { EmptyBoardIntro } from "@/components/board/empty-board"
import { ListStrip } from "@/components/board/list-strip"
import { MoveCardPanel } from "@/components/board/move-card-panel"
import { cssVar, focusCardMenu, milliseconds, playMove, prefersReducedMotion, snapshotCards } from "@/components/board/move-motion"
import { CardFace } from "@/components/card-face"
import { Kanban, KanbanBoard, KanbanOverlay } from "@/components/reui/kanban"
import { useToastManager } from "@/components/ui/toast"
import { findPlacement, landingPlacement } from "@/lib/board/placement"
import { cn } from "@/lib/utils"

type CardsByList = Record<string, BoardCardData[]>
type DragKind = "card" | "list"
type MoveTarget = { card: BoardCardData, from: Placement, anchor: HTMLElement | null }

const SCREEN_READER_INSTRUCTIONS: ScreenReaderInstructions = {
  draggable: "Press Space to pick up. While dragging, use the arrow keys to move, Space or Enter to drop, and Escape to cancel.",
}

const cardId = (card: BoardCardData) => card.id

type Preview = { basis: BoardListData[], cardsByList: CardsByList }

export type BoardCallbacks = {
  onMoveCard?: (cardId: string, to: MoveDestination, onRollback: () => void) => void
  onMoveList?: (listId: string, index: number) => void
  onAddCard?: (listId: string, title: string) => void
  onAddList?: (name: string) => void
  onRenameList?: (listId: string, name: string) => void
  onArchiveList?: (listId: string) => void
  onArchiveCard?: (cardId: string) => void
  onCopyCard?: (cardId: string) => void
  onCopyList?: (listId: string) => void
}

type BoardProps = Readonly<BoardCallbacks & {
  lists: BoardListData[]
  onOpenCard?: (cardId: string) => void
}>

export function Board({ lists: boardLists, onOpenCard, onMoveCard, onMoveList, onAddCard, onAddList, onRenameList, onArchiveList, onArchiveCard, onCopyCard, onCopyList }: BoardProps) {
  const [preview, setPreview] = useState<Preview>()
  const [dragging, setDragging] = useState(false)
  const cardsByList: CardsByList = preview && (dragging || preview.basis === boardLists)
    ? preview.cardsByList
    : Object.fromEntries(boardLists.map(list => [list.id, list.cards]))
  const lists: Record<string, BoardListMeta> = Object.fromEntries(boardLists.map(({ cards: _, ...list }) => [list.id, list]))
  const [dragKind, setDragKind] = useState<DragKind>("card")
  const [dropAnimation, setDropAnimation] = useState<DropAnimation | null>(null)
  const [status, setStatus] = useState("")
  const [moveTarget, setMoveTarget] = useState<MoveTarget>()
  const [moveOpen, setMoveOpen] = useState(false)
  const pendingMoveRef = useRef<MoveDestination>(undefined)
  const originRef = useRef<Placement>(undefined)
  const boardRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [currentSlot, setCurrentSlot] = useState(0)
  const toastManager = useToastManager()
  const motionRef = useRef<{ before: CardSnapshot, id: string, focusMenu: boolean, basis: BoardListData[] | undefined }>(undefined)
  const renderedListsRef = useRef<BoardListData[]>(undefined)

  useLayoutEffect(() => {
    renderedListsRef.current = boardLists
    const motion = motionRef.current
    const root = boardRef.current
    if (!motion || !root || motion.basis === boardLists)
      return
    motionRef.current = undefined
    playMove(root, motion.before, motion.id)
    if (motion.focusMenu)
      focusCardMenu(root, motion.id)
  }, [boardLists])

  function armMoveMotion(id: string, focusMenu: boolean) {
    const root = boardRef.current
    if (!root)
      return
    motionRef.current = {
      before: snapshotCards(root),
      id,
      focusMenu,
      basis: renderedListsRef.current,
    }
  }

  const isList = (id: string) => id in cardsByList
  const cardTitle = (id: string) => findCard(cardsByList, id)?.title ?? ""
  const listName = (id: string) => listMeta(lists, id).name
  const empty = Object.keys(cardsByList).length === 0
  const moveLists = Object.entries(cardsByList).map(([id, cards]) => ({
    id,
    name: listName(id),
    color: listMeta(lists, id).color,
    count: cards.length,
  }))

  function describe({ listId, index, total }: Placement) {
    return `${listName(listId)}, position ${index + 1} of ${total}`
  }

  function listPosition(id: string) {
    const ids = Object.keys(cardsByList)
    return `position ${ids.indexOf(id) + 1} of ${ids.length}`
  }

  const announcements: Announcements = {
    onDragStart({ active }) {
      const id = String(active.id)
      if (isList(id))
        return `Picked up list ${listName(id)}, ${listPosition(id)}.`
      const from = findPlacement(cardsByList, cardId, id)
      return from && `Picked up ${cardTitle(id)} in ${describe(from)}.`
    },
    onDragOver({ active, over }) {
      if (!over || over.id === active.id)
        return undefined
      const id = String(active.id)
      if (isList(id))
        return `List ${listName(id)} is over ${listPosition(String(over.id))}.`
      const to = landingPlacement(cardsByList, cardId, id, String(over.id))
      return to && `${cardTitle(id)} is over ${describe(to)}.`
    },
    onDragEnd({ active, over }) {
      const id = String(active.id)
      if (isList(id)) {
        return `Moved list ${listName(id)} to ${listPosition(over
          ? String(over.id)
          : id)}.`
      }
      const to = landingPlacement(cardsByList, cardId, id, over
        ? String(over.id)
        : undefined)
      return to && `Moved ${cardTitle(id)} to ${describe(to)}.`
    },
    onDragCancel({ active }) {
      const id = String(active.id)
      if (isList(id))
        return `Put list ${listName(id)} back.`
      const origin = originRef.current
      return origin && `Put ${cardTitle(id)} back in ${describe(origin)}.`
    },
  }

  function handleDragStart({ active }: DragStartEvent) {
    setPreview(undefined)
    setDragging(true)
    const id = String(active.id)
    originRef.current = findPlacement(cardsByList, cardId, id)
    const kind = isList(id)
      ? "list"
      : "card"
    setDragKind(kind)
    setDropAnimation(readDropAnimation(kind))
  }

  const openCard = onOpenCard && ((card: BoardCardData) => onOpenCard(card.id))

  function startMove(card: BoardCardData, anchor: HTMLElement | null) {
    const from = findPlacement(cardsByList, cardId, card.id)
    if (!from)
      return
    setMoveTarget({ card, from, anchor })
    setMoveOpen(true)
  }

  function submitMove(to: MoveDestination) {
    pendingMoveRef.current = to
    setMoveOpen(false)
  }

  function handleDragEnd() {
    setDragging(false)
    setPreview(current => current && { ...current, basis: boardLists })
  }

  function relocate(id: string, to: MoveDestination, focusMenu: boolean) {
    armMoveMotion(id, focusMenu)
    onMoveCard?.(id, to, () => armMoveMotion(id, false))
  }

  function focusAfterMovePanel() {
    const moving = pendingMoveRef.current !== undefined
    return !moving && (moveTarget?.anchor ?? true)
  }

  function finishMove() {
    const to = pendingMoveRef.current
    pendingMoveRef.current = undefined
    setMoveTarget(undefined)
    if (!moveTarget || !to)
      return
    const { card, from } = moveTarget
    if (to.listId === from.listId && to.index === from.index) {
      if (boardRef.current)
        focusCardMenu(boardRef.current, card.id)
      return
    }
    moveCard(card, from, to)
  }

  function moveCard(card: BoardCardData, from: Placement, to: MoveDestination) {
    const total = to.listId === from.listId
      ? from.total
      : (cardsByList[to.listId]?.length ?? 0) + 1
    relocate(card.id, to, true)
    const toastId = toastManager.add({
      title: `Moved ${card.title} to ${describe({ ...to, total })}.`,
      actionProps: {
        children: "Undo",
        onClick() {
          toastManager.close(toastId)
          relocate(card.id, from, true)
          setStatus(`Moved ${card.title} back to ${describe(from)}.`)
        },
      },
    })
  }

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller)
      return
    const observer = new ResizeObserver(() => setCurrentSlot(slotInView(scroller)))
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [])

  function trackCurrentSlot() {
    if (scrollerRef.current)
      setCurrentSlot(slotInView(scrollerRef.current))
  }

  function jumpToSlot(slot: number) {
    const scroller = scrollerRef.current
    const target = scroller?.querySelectorAll<HTMLElement>("[data-board-slot]")[slot]
    if (!scroller || !target)
      return
    scroller.scrollTo({
      left: slotScrollLeft(scroller, target),
      behavior: prefersReducedMotion()
        ? "instant"
        : "smooth",
    })
    const focusable = target.matches("button")
      ? target
      : target.querySelector<HTMLElement>("input, button")
    focusable?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={boardRef}
      className="flex min-h-0 flex-1 flex-col [--strip-h:calc(var(--size-control)+1rem)] max-sm:@container max-sm:scroll-pt-(--strip-h) max-sm:overflow-y-auto"
    >
      <p role="status" className="min-h-5 px-list-gap text-meta text-muted-foreground">
        {status}
      </p>
      {!empty && (
        <ListStrip
          lists={moveLists}
          current={Math.min(currentSlot, moveLists.length)}
          readOnly={!onAddList}
          onJump={jumpToSlot}
        />
      )}
      <Kanban
        value={cardsByList}
        onValueChange={next => setPreview({ basis: boardLists, cardsByList: next })}
        onValueCommit={(_, { kind, event, overContainer, overIndex }) => {
          const id = String(event.active.id)
          if (kind === "column")
            onMoveList?.(id, overIndex)
          else
            onMoveCard?.(id, { listId: overContainer, index: overIndex }, () => armMoveMotion(id, false))
        }}
        getItemValue={cardId}
        restoreOnCancel
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragEnd}
        accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
        className="group/kanban flex min-h-0 flex-1 flex-col"
      >
        <KanbanBoard
          ref={scrollerRef}
          onScroll={trackCurrentSlot}
          className={cn(
            "relative flex min-h-0 flex-1 scroll-px-list-gap gap-list-gap overflow-x-auto px-list-gap pt-2 pb-list-gap",
            empty
              ? "flex-col items-center justify-center gap-6 text-center [&>[data-board-slot]]:justify-center"
              : "items-start max-sm:min-h-80 max-sm:snap-x max-sm:snap-mandatory max-sm:pe-[calc(var(--spacing-list-gap)+2rem)] max-sm:group-data-[dragging=true]/kanban:snap-none",
          )}
        >
          {empty && <EmptyBoardIntro readOnly={!onAddList} />}
          {Object.entries(cardsByList).map(([listId, cards]) => (
            <BoardList
              key={listId}
              list={listMeta(lists, listId)}
              cards={cards}
              movable={onMoveList !== undefined}
              onAddCard={onAddCard}
              onOpenCard={openCard}
              onMoveCard={onMoveCard && startMove}
              onRenameList={onRenameList}
              onArchiveList={onArchiveList}
              onArchiveCard={onArchiveCard}
              onCopyCard={onCopyCard}
              onCopyList={onCopyList}
            />
          ))}
          {onAddList && <AddList onAdd={onAddList} />}
        </KanbanBoard>
        <KanbanOverlay
          dropAnimation={dropAnimation}
          className={cn(dragKind === "card" && "scale-[1.02] -rotate-[1.5deg] animate-lift rounded-card shadow-lift motion-reduce:animate-none")}
        >
          {({ value, variant }) => {
            const id = String(value)
            if (variant === "column")
              return <BoardListOverlay list={listMeta(lists, id)} cards={cardsByList[id] ?? []} />
            const card = findCard(cardsByList, id)
            return card && <CardFace card={card} />
          }}
        </KanbanOverlay>
      </Kanban>
      {moveTarget && (
        <MoveCardPanel
          open={moveOpen}
          cardTitle={moveTarget.card.title}
          from={moveTarget.from}
          lists={moveLists}
          anchor={moveTarget.anchor}
          onSubmit={submitMove}
          onOpenChange={setMoveOpen}
          onClosed={finishMove}
          finalFocus={focusAfterMovePanel}
        />
      )}
    </div>
  )
}

function slotScrollLeft(scroller: HTMLElement, slot: HTMLElement) {
  const offset = slot.getBoundingClientRect().left - scroller.getBoundingClientRect().left
  return scroller.scrollLeft + offset - Number.parseFloat(getComputedStyle(scroller).scrollPaddingLeft)
}

function slotInView(scroller: HTMLElement) {
  const slots = [
    ...scroller.querySelectorAll<HTMLElement>("[data-board-slot]"),
  ]
  let nearest = 0
  let nearestDistance = Infinity
  for (const [index, slot] of slots.entries()) {
    const distance = Math.abs(slotScrollLeft(scroller, slot) - scroller.scrollLeft)
    if (distance < nearestDistance) {
      nearest = index
      nearestDistance = distance
    }
  }
  return nearest
}

function listMeta(lists: Record<string, BoardListMeta>, id: string) {
  const meta = lists[id]
  if (!meta)
    throw new Error(`Board has cards for list ${id} but no list with that id`)
  return meta
}

function findCard(cardsByList: CardsByList, id: string) {
  for (const cards of Object.values(cardsByList)) {
    const card = cards.find(item => item.id === id)
    if (card)
      return card
  }
  return undefined
}

const cardDropKeyframes: DropAnimationKeyframeResolver = ({ transform }) => [
  {
    transform: CSS.Transform.toString(transform.initial),
    rotate: "-1.5deg",
    scale: "1.02",
    boxShadow: cssVar("--shadow-lift"),
  },
  {
    transform: CSS.Transform.toString(transform.final),
    rotate: "0deg",
    scale: "1",
    boxShadow: cssVar("--shadow-card"),
  },
]

function readDropAnimation(kind: DragKind): DropAnimation | null {
  if (prefersReducedMotion())
    return null
  return {
    duration: milliseconds(cssVar("--duration-base")),
    easing: cssVar("--ease-enter"),
    ...(kind === "card" && { keyframes: cardDropKeyframes }),
    sideEffects: defaultDropAnimationSideEffects({
      styles: {
        active: { opacity: "0" },
      },
    }),
  }
}
