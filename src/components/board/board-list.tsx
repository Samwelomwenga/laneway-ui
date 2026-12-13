"use client"

import type { BoardCardData, BoardListMeta } from "@/types/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { Add01Icon, Cancel01Icon, DragDropIcon, MoreHorizontalIcon } from "@hugeicons/core-free-icons"
import { useEffect, useId, useRef, useState } from "react"
import { useController, useForm } from "react-hook-form"
import { BoardCard } from "@/components/board/board-card"
import { InlineComposer } from "@/components/board/inline-composer"
import { focusSiblingControl } from "@/components/board/move-motion"
import { CardFace } from "@/components/card-face"
import { Icon } from "@/components/icon"
import { KanbanColumn, KanbanColumnContent, KanbanColumnHandle } from "@/components/reui/kanban"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { CARD_TITLE_MAX_LENGTH, createCardSchema, createListSchema, NAME_MAX_LENGTH } from "@/lib/board-schemas"
import { cn } from "@/lib/utils"

const LIST_SURFACE = "flex max-h-full w-list-w shrink-0 flex-col gap-card-gap rounded-list p-list-pad max-sm:w-list-w-phone max-sm:snap-start"

export function BoardList({
  list,
  cards,
  movable,
  onAddCard,
  onOpenCard,
  onMoveCard,
  onRenameList,
  onArchiveList,
  onArchiveCard,
  onCopyCard,
  onCopyList,
}: Readonly<{
  list: BoardListMeta
  cards: BoardCardData[]
  movable: boolean
  onAddCard?: (listId: string, title: string) => void
  onOpenCard?: (card: BoardCardData) => void
  onMoveCard?: (card: BoardCardData, anchor: HTMLElement | null) => void
  onRenameList?: (listId: string, name: string) => void
  onArchiveList?: (listId: string) => void
  onArchiveCard?: (cardId: string) => void
  onCopyCard?: (cardId: string) => void
  onCopyList?: (listId: string) => void
}>) {
  const headingId = useId()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const rename = useComposerToggle()
  const settled = list.pending !== true
  const grip = settled && movable && <ListGrip listName={list.name} />
  const menu = settled && (onRenameList || onArchiveList || onCopyList) && (
    <ListMenu
      listName={list.name}
      triggerRef={rename.triggerRef}
      onRename={onRenameList && rename.open}
      onCopy={onCopyList && (() => onCopyList(list.id))}
      onArchive={onArchiveList && (() => onArchiveList(list.id))}
    />
  )

  return (
    <KanbanColumn
      value={list.id}
      disabled={!movable || !settled}
      data-color={list.color}
      aria-labelledby={headingId}
      aria-busy={!settled || undefined}
      data-board-slot
      render={<section />}
      className={cn(
        LIST_SURFACE,
        "group/list",
        list.color ? "bg-label-list" : "bg-list",
        "data-[dragging=true]:bg-foreground/9 data-[dragging=true]:*:opacity-0",
        !settled && "pointer-events-none",
      )}
    >
      {rename.composing && onRenameList
        ? (
            <RenameListForm
              name={list.name}
              headingId={headingId}
              onSave={name => onRenameList(list.id, name)}
              onClose={rename.cancel}
            />
          )
        : <ListHeader list={list} count={cards.length} headingId={headingId} grip={grip} menu={menu} />}
      <KanbanColumnContent
        ref={scrollerRef}
        value={list.id}
        className="relative -m-1 min-h-0 scroll-py-1 overflow-y-auto p-1"
      >
        {cards.map(card => (
          <BoardCard
            key={card.id}
            card={card}
            onOpen={onOpenCard}
            onMove={onMoveCard}
            onArchive={onArchiveCard && (() => onArchiveCard(card.id))}
            onCopy={onCopyCard && (() => onCopyCard(card.id))}
          />
        ))}
      </KanbanColumnContent>
      {settled && onAddCard && (
        <AddCard
          listName={list.name}
          onAdd={(title) => {
            onAddCard(list.id, title)
            requestAnimationFrame(() => scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight }))
          }}
        />
      )}
    </KanbanColumn>
  )
}

export function BoardListOverlay({ list, cards }: Readonly<{ list: BoardListMeta, cards: BoardCardData[] }>) {
  return (
    <div
      data-color={list.color}
      className={cn(LIST_SURFACE, "max-h-[80dvh] overflow-hidden shadow-lift", list.color ? "bg-label-list" : "bg-list")}
    >
      <ListHeader list={list} count={cards.length} />
      <div className="flex flex-col gap-card-gap">
        {cards.map(card => <CardFace key={card.id} card={card} />)}
      </div>
    </div>
  )
}

function ListHeader({
  list,
  count,
  headingId,
  grip,
  menu,
}: Readonly<{
  list: BoardListMeta
  count: number
  headingId?: string
  grip?: React.ReactNode
  menu?: React.ReactNode
}>) {
  return (
    <header className="flex min-h-control items-center gap-2 rounded-card ps-2 pe-1 text-foreground group-focus-within/list:bg-primary group-focus-within/list:text-primary-foreground">
      <h2 id={headingId} className="min-w-0 flex-1 truncate text-heading">
        {list.name}
        <span className="sr-only">{`, ${cardCount(count)}`}</span>
      </h2>
      <span aria-hidden className="text-meta text-muted-foreground group-focus-within/list:text-primary-foreground">{count}</span>
      {menu}
      {grip}
    </header>
  )
}

function ListMenu({
  listName,
  triggerRef,
  onRename,
  onCopy,
  onArchive,
}: Readonly<{
  listName: string
  triggerRef: (trigger: HTMLButtonElement | null) => void
  onRename?: () => void
  onCopy?: () => void
  onArchive?: () => void
}>) {
  const pendingActionRef = useRef<() => void>(undefined)
  const buttonRef = useRef<HTMLButtonElement>(null)

  function runActionOnceClosed(open: boolean) {
    const action = pendingActionRef.current
    if (open || !action)
      return
    pendingActionRef.current = undefined
    action()
  }

  function trackTrigger(trigger: HTMLButtonElement | null) {
    buttonRef.current = trigger
    triggerRef(trigger)
  }

  return (
    <DropdownMenu onOpenChangeComplete={runActionOnceClosed}>
      <DropdownMenuTrigger
        ref={trackTrigger}
        render={<Button variant="ghost" size="icon" className="group-focus-within/list:text-primary-foreground" />}
      >
        <Icon icon={MoreHorizontalIcon} />
        <span className="sr-only">{`Actions for list ${listName}`}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onRename && (
          <DropdownMenuItem
            onClick={() => {
              pendingActionRef.current = onRename
            }}
          >
            Rename list
          </DropdownMenuItem>
        )}
        {onCopy && (
          <DropdownMenuItem
            onClick={() => {
              pendingActionRef.current = onCopy
            }}
          >
            Copy list…
          </DropdownMenuItem>
        )}
        {onArchive && (
          <DropdownMenuItem
            onClick={() => {
              pendingActionRef.current = () => {
                focusSiblingControl(buttonRef.current?.closest("[data-board-slot]"), "button[data-board-slot], header button")
                onArchive()
              }
            }}
          >
            Archive list
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function RenameListForm({
  name,
  headingId,
  onSave,
  onClose,
}: Readonly<{
  name: string
  headingId: string
  onSave: (name: string) => void
  onClose: () => void
}>) {
  const errorId = useId()
  const form = useForm({
    resolver: zodResolver(createListSchema),
    defaultValues: { name },
  })
  const { setFocus } = form
  const { field, fieldState } = useController({ control: form.control, name: "name" })
  const error = fieldState.error?.message

  useEffect(() => {
    setFocus("name", { shouldSelect: true })
  }, [setFocus])

  return (
    <form
      noValidate
      className="flex flex-col gap-1.5"
      onSubmit={event => void form.handleSubmit((values) => {
        if (values.name !== name)
          onSave(values.name)
        onClose()
      })(event)}
    >
      <h2 id={headingId} className="sr-only">{name}</h2>
      <Input
        {...field}
        aria-label={`New name for ${name}`}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error === undefined
          ? undefined
          : errorId}
        autoComplete="off"
        maxLength={NAME_MAX_LENGTH}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault()
            onClose()
          }
        }}
      />
      {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
      <div className="flex items-center gap-1.5">
        <Button type="submit">Save</Button>
        <Button type="button" variant="ghost" size="icon" onClick={onClose}>
          <Icon icon={Cancel01Icon} />
          <span className="sr-only">Cancel</span>
        </Button>
      </div>
    </form>
  )
}

export function cardCount(count: number) {
  return `${count} ${count === 1
    ? "card"
    : "cards"}`
}

function ListGrip({ listName }: Readonly<{ listName: string }>) {
  return (
    <KanbanColumnHandle
      cursor={false}
      render={<button type="button" />}
      className="flex size-control-sm cursor-grab items-center justify-center rounded-control outline-none focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon icon={DragDropIcon} />
      <span className="sr-only">{`Drag list ${listName}`}</span>
    </KanbanColumnHandle>
  )
}

function useComposerToggle() {
  const [composing, setComposing] = useState(false)
  const returnFocusRef = useRef(false)

  function focusTriggerRef(trigger: HTMLButtonElement | null) {
    if (trigger && returnFocusRef.current) {
      returnFocusRef.current = false
      trigger.focus()
    }
  }

  return {
    composing,
    open: () => setComposing(true),
    cancel: () => {
      returnFocusRef.current = true
      setComposing(false)
    },
    triggerRef: focusTriggerRef,
  }
}

function AddCard({ listName, onAdd }: Readonly<{ listName: string, onAdd: (title: string) => void }>) {
  const { composing, open, cancel, triggerRef } = useComposerToggle()

  if (composing) {
    return (
      <InlineComposer
        label={`New card title for ${listName}`}
        placeholder="Enter a title"
        schema={createCardSchema.shape.title}
        maxLength={CARD_TITLE_MAX_LENGTH}
        submitLabel="Add card"
        onSubmit={onAdd}
        onCancel={cancel}
      />
    )
  }

  return (
    <Button
      ref={triggerRef}
      variant="ghost"
      className="w-full justify-start px-2 text-muted-foreground hover:text-accent-foreground"
      onClick={open}
    >
      <Icon icon={Add01Icon} />
      Add a card
    </Button>
  )
}

export function AddList({ onAdd }: Readonly<{ onAdd: (name: string) => void }>) {
  const { composing, open, cancel, triggerRef } = useComposerToggle()

  if (composing) {
    return (
      <div data-board-slot className={cn(LIST_SURFACE, "bg-list")}>
        <InlineComposer
          label="New list name"
          placeholder="Enter a list name"
          schema={createListSchema.shape.name}
          maxLength={NAME_MAX_LENGTH}
          submitLabel="Add list"
          onSubmit={onAdd}
          onCancel={cancel}
        />
      </div>
    )
  }

  return (
    <Button
      ref={triggerRef}
      data-board-slot
      variant="ghost"
      className={cn(LIST_SURFACE, "h-auto min-h-[calc(var(--size-control)+var(--spacing-list-pad)*2)] flex-row items-center justify-start px-4 text-muted-foreground outline-offset-0 hover:text-accent-foreground")}
      onClick={open}
    >
      <Icon icon={Add01Icon} />
      Add a list
    </Button>
  )
}
