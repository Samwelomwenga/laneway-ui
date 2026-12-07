"use client"

import type { Announcements, DropAnimation, ScreenReaderInstructions } from "@dnd-kit/core"
import type { CheckItem, ChecklistData, ChecklistEdits } from "@/types/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { Add01Icon, DragDropVerticalIcon, MoreHorizontalIcon } from "@hugeicons/core-free-icons"
import { useId, useRef, useState } from "react"
import { useController, useForm } from "react-hook-form"
import { z } from "zod"
import { InlineComposer } from "@/components/board/inline-composer"
import { cssVar, milliseconds, prefersReducedMotion } from "@/components/board/move-motion"
import { Icon } from "@/components/icon"
import { Kanban, KanbanBoard, KanbanColumn, KanbanColumnContent, KanbanColumnHandle, KanbanItem, KanbanItemHandle, KanbanOverlay } from "@/components/reui/kanban"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuGroupLabel, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { CHECK_ITEM_NAME_MAX_LENGTH, checklistNameSchema, createCheckItemSchema, NAME_MAX_LENGTH } from "@/lib/board-schemas"
import { findPlacement, landingPlacement } from "@/lib/board/placement"
import { cn, plural } from "@/lib/utils"

const SCREEN_READER_INSTRUCTIONS: ScreenReaderInstructions = {
  draggable: "Press Space to pick up. While dragging, use the arrow keys to move, Space or Enter to drop, and Escape to cancel.",
}

const GRIP_CLASS = "flex w-6 shrink-0 cursor-grab items-center justify-center self-stretch rounded-control text-muted-foreground outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring pointer-coarse:w-control-sm"

const HOVER_REVEAL_CLASS = "pointer-fine:opacity-0 pointer-fine:group-focus-within/item:opacity-100 pointer-fine:group-hover/item:opacity-100 pointer-fine:aria-expanded:opacity-100"

const checkItemId = (item: CheckItem) => item.id

const focusOnMount = (element: HTMLInputElement | null) => element?.focus()

type Columns = Record<string, CheckItem[]>

type Preview = { basis: ChecklistData[], columns: Columns }

function Counter({ items }: Readonly<{ items: CheckItem[] }>) {
  if (items.length === 0)
    return null
  const checked = items.filter(item => item.checked).length
  return (
    <p className={cn("shrink-0 text-meta text-muted-foreground", checked === items.length && "text-success")}>
      {`${checked} of ${items.length} checked`}
    </p>
  )
}

export function Checklists({
  checklists,
  edits,
  onDraggingChange,
}: Readonly<{
  checklists: ChecklistData[]
  edits: ChecklistEdits
  onDraggingChange: (dragging: boolean) => void
}>) {
  const [preview, setPreview] = useState<Preview>()
  const [dragging, setDragging] = useState(false)
  const [dropAnimation, setDropAnimation] = useState<DropAnimation | null>(null)
  const [adding, setAdding] = useState(false)
  const [status, setStatus] = useState("")
  const [announcer, setAnnouncer] = useState<HTMLElement | null>(null)
  const [deleting, setDeleting] = useState<ChecklistData>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const originRef = useRef<{ checklistId: string, index: number }>(undefined)

  const open = checklists.filter(checklist => !checklist.archived)
  const archived = checklists.filter(checklist => checklist.archived)
  const columns: Columns = preview && (dragging || preview.basis === checklists)
    ? preview.columns
    : Object.fromEntries(open.map(checklist => [checklist.id, checklist.items]))
  const order = Object.keys(columns)
  const byId = new Map(checklists.map(checklist => [checklist.id, checklist]))
  const shown = order.flatMap(id => byId.get(id) ?? [])

  const nameOf = (id: string) => byId.get(id)?.name ?? ""
  const isChecklist = (id: string) => id in columns
  const itemName = (id: string) => Object.values(columns).flat().find(item => item.id === id)?.name ?? ""
  const checklistPosition = (id: string) => `position ${order.indexOf(id) + 1} of ${order.length}`
  const describe = (checklistId: string, index: number, total: number) => `${nameOf(checklistId)}, position ${index + 1} of ${total}`

  const announcements: Announcements = {
    onDragStart({ active }) {
      const id = String(active.id)
      if (isChecklist(id))
        return `Picked up checklist ${nameOf(id)}, ${checklistPosition(id)}.`
      const from = findPlacement(columns, checkItemId, id)
      return from && `Picked up ${itemName(id)} in ${describe(from.listId, from.index, from.total)}.`
    },
    onDragOver({ active, over }) {
      if (!over || over.id === active.id)
        return undefined
      const id = String(active.id)
      if (isChecklist(id))
        return `Checklist ${nameOf(id)} is over ${checklistPosition(String(over.id))}.`
      const to = landingPlacement(columns, checkItemId, id, String(over.id))
      return to && `${itemName(id)} is over ${describe(to.listId, to.index, to.total)}.`
    },
    onDragEnd({ active, over }) {
      const id = String(active.id)
      const overId = over
        ? String(over.id)
        : id
      if (isChecklist(id))
        return `Moved checklist ${nameOf(id)} to ${checklistPosition(overId)}.`
      const to = landingPlacement(columns, checkItemId, id, overId)
      return to && `Moved ${itemName(id)} to ${describe(to.listId, to.index, to.total)}.`
    },
    onDragCancel({ active }) {
      const id = String(active.id)
      if (isChecklist(id))
        return `Put checklist ${nameOf(id)} back.`
      const origin = originRef.current
      return origin && `Put ${itemName(id)} back in ${describe(origin.checklistId, origin.index, columns[origin.checklistId]?.length ?? 0)}.`
    },
  }

  function setDrag(next: boolean) {
    setDragging(next)
    onDraggingChange(next)
  }

  function stepChecklist(checklist: ChecklistData, by: -1 | 1) {
    const to = order.indexOf(checklist.id) + by
    edits.onMove(checklist.id, to)
    setStatus(`Moved checklist ${checklist.name} to position ${to + 1} of ${order.length}.`)
  }

  function archive(checklist: ChecklistData) {
    edits.onArchive(checklist.id)
    setStatus(`Archived ${checklist.name}.`)
  }

  return (
    <div className="flex flex-col gap-section-gap">
      {shown.length > 0 && (
        <Kanban<CheckItem>
          value={columns}
          onValueChange={next => setPreview({ basis: checklists, columns: next })}
          onValueCommit={(_, { kind, event, activeContainer, activeIndex, overContainer, overIndex }) => {
            const id = String(event.active.id)
            if (kind === "column") {
              if (overIndex !== order.indexOf(id))
                edits.onMove(id, overIndex)
            }
            else if (overContainer !== activeContainer || overIndex !== activeIndex) {
              edits.onMoveItem(id, overContainer, overIndex)
            }
          }}
          getItemValue={checkItemId}
          restoreOnCancel
          onDragStart={({ active }) => {
            const from = findPlacement(columns, checkItemId, String(active.id))
            originRef.current = from && { checklistId: from.listId, index: from.index }
            setDropAnimation(readDropAnimation())
            setDrag(true)
          }}
          onDragEnd={() => setDrag(false)}
          onDragCancel={() => setDrag(false)}
          accessibility={{
            announcements,
            screenReaderInstructions: SCREEN_READER_INSTRUCTIONS,
            container: announcer ?? undefined,
          }}
        >
          <KanbanBoard className="flex flex-col gap-section-gap">
            {shown.map((checklist, index) => (
              <OpenChecklist
                key={checklist.id}
                checklist={checklist}
                items={columns[checklist.id] ?? []}
                others={shown.filter(other => other.id !== checklist.id && other.pending !== true)}
                isFirst={index === 0}
                isLast={index === shown.length - 1}
                edits={edits}
                onStep={by => stepChecklist(checklist, by)}
                onArchive={() => archive(checklist)}
                onStatus={setStatus}
              />
            ))}
          </KanbanBoard>
          <KanbanOverlay dropAnimation={dropAnimation}>
            {({ value, variant }) => (
              <div className="rounded-control bg-popover px-3 py-2 text-card-title shadow-lift">
                {variant === "column"
                  ? nameOf(String(value))
                  : itemName(String(value))}
              </div>
            )}
          </KanbanOverlay>
        </Kanban>
      )}
      {adding
        ? (
            <ChecklistNameForm
              schema={checklistNameSchema}
              onSubmit={(name) => {
                edits.onCreate(name)
                setAdding(false)
              }}
              onCancel={() => setAdding(false)}
            />
          )
        : (
            <Button variant="secondary" className="self-start" onClick={() => setAdding(true)}>
              <Icon icon={Add01Icon} />
              Add checklist
            </Button>
          )}
      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer text-meta text-muted-foreground">{`Archived checklists (${archived.length})`}</summary>
          <ul aria-label="Archived checklists" className="mt-2 flex flex-col">
            {archived.map(checklist => (
              <li key={checklist.id} className="flex min-h-control items-center gap-2 ps-6">
                <span className="min-w-0 flex-1 text-card-title wrap-break-word text-muted-foreground">{checklist.name}</span>
                <Counter items={checklist.items} />
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      edits.onRestore(checklist.id)
                      setStatus(`Restored ${checklist.name}.`)
                    }}
                  >
                    Restore
                    <span className="sr-only">{` ${checklist.name}`}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => {
                      setDeleting(checklist)
                      setDeleteOpen(true)
                    }}
                  >
                    Delete
                    <span className="sr-only">{` ${checklist.name}`}</span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
      {deleting && (
        <ConfirmDelete
          open={deleteOpen}
          checklist={deleting}
          onConfirm={() => {
            edits.onDelete(deleting.id)
            setStatus(`Deleted ${deleting.name}.`)
            setDeleteOpen(false)
          }}
          onOpenChange={setDeleteOpen}
          onClosed={() => setDeleting(undefined)}
        />
      )}
      <p role="status" className="sr-only">{status}</p>
      <div ref={setAnnouncer} />
    </div>
  )
}

function OpenChecklist({
  checklist,
  items,
  others,
  isFirst,
  isLast,
  edits,
  onStep,
  onArchive,
  onStatus,
}: Readonly<{
  checklist: ChecklistData
  items: CheckItem[]
  others: ChecklistData[]
  isFirst: boolean
  isLast: boolean
  edits: ChecklistEdits
  onStep: (by: -1 | 1) => void
  onArchive: () => void
  onStatus: (status: string) => void
}>) {
  const [adding, setAdding] = useState(false)
  const headerRef = useRef<HTMLDivElement>(null)
  const pending = checklist.pending === true

  function focusAdd() {
    const section = headerRef.current?.closest("section")
    const target = section?.querySelector<HTMLElement>("[data-add-check-item]") ?? section?.querySelector<HTMLElement>("textarea")
    target?.focus()
  }

  return (
    <KanbanColumn
      value={checklist.id}
      disabled={pending}
      render={<section aria-label={checklist.name} />}
      className="flex flex-col gap-field-gap rounded-control data-[dragging=true]:bg-foreground/9 data-[dragging=true]:*:opacity-0"
    >
      <div ref={headerRef} className="flex items-center gap-1">
        {pending
          ? <span className="w-6 shrink-0" />
          : (
              <KanbanColumnHandle cursor={false} render={<button type="button" />} className={GRIP_CLASS}>
                <Icon icon={DragDropVerticalIcon} />
                <span className="sr-only">{`Drag checklist ${checklist.name}`}</span>
              </KanbanColumnHandle>
            )}
        <ChecklistHeading
          name={checklist.name}
          onRename={pending
            ? undefined
            : name => edits.onRename(checklist.id, name)}
        />
        <Counter items={items} />
        {!pending && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" />}>
              <Icon icon={MoreHorizontalIcon} />
              <span className="sr-only">{`Actions for checklist ${checklist.name}`}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={isFirst} onClick={() => onStep(-1)}>Move up</DropdownMenuItem>
              <DropdownMenuItem disabled={isLast} onClick={() => onStep(1)}>Move down</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onArchive}>Archive checklist</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <KanbanColumnContent value={checklist.id} render={<ul />} className="flex min-h-2 flex-col">
        {items.map((item, index) => (
          <CheckItemRow
            key={item.id}
            item={item}
            isFirst={index === 0}
            isLast={index === items.length - 1}
            others={others}
            edits={edits}
            onStep={(by) => {
              edits.onMoveItem(item.id, checklist.id, index + by)
              onStatus(`Moved ${item.name} to position ${index + by + 1} of ${items.length}.`)
            }}
            onMoveTo={(other) => {
              edits.onMoveItem(item.id, other.id, other.items.length)
              onStatus(`Moved ${item.name} to ${other.name}.`)
            }}
            onDeleted={() => {
              edits.onDeleteItem(item.id)
              onStatus(`Deleted ${item.name}.`)
              focusAdd()
            }}
          />
        ))}
      </KanbanColumnContent>
      {!pending && (adding
        ? (
            <InlineComposer
              label="Check item name"
              placeholder="Add a check item"
              submitLabel="Add"
              schema={createCheckItemSchema.shape.name}
              maxLength={CHECK_ITEM_NAME_MAX_LENGTH}
              onSubmit={name => edits.onCreateItem(checklist.id, name)}
              onCancel={() => {
                setAdding(false)
                requestAnimationFrame(focusAdd)
              }}
            />
          )
        : (
            <Button data-add-check-item variant="ghost" className="self-start" onClick={() => setAdding(true)}>
              <Icon icon={Add01Icon} />
              Add a check item
            </Button>
          ))}
    </KanbanColumn>
  )
}

function ChecklistHeading({ name, onRename }: Readonly<{ name: string, onRename: ((name: string) => void) | undefined }>) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string>()
  const errorId = useId()
  const cancelledRef = useRef(false)

  if (editing && onRename) {
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Input
          aria-label="Checklist name"
          aria-invalid={error !== undefined || undefined}
          aria-describedby={error === undefined
            ? undefined
            : errorId}
          ref={focusOnMount}
          defaultValue={name}
          maxLength={NAME_MAX_LENGTH}
          onFocus={event => event.currentTarget.select()}
          onBlur={(event) => {
            const parsed = checklistNameSchema.safeParse(event.currentTarget.value)
            if (!cancelledRef.current && parsed.success && parsed.data !== name)
              onRename(parsed.data)
            cancelledRef.current = false
            setError(undefined)
            setEditing(false)
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault()
              const parsed = checklistNameSchema.safeParse(event.currentTarget.value)
              if (parsed.success)
                event.currentTarget.blur()
              else
                setError(parsed.error.issues[0]?.message)
            }
            else if (event.key === "Escape") {
              event.preventDefault()
              cancelledRef.current = true
              event.currentTarget.blur()
            }
          }}
          className="h-control-sm"
        />
        {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
      </div>
    )
  }
  return (
    <h3 className="min-w-0 flex-1 text-heading">
      {onRename
        ? (
            <button type="button" aria-label={`Rename ${name}`} className="max-w-full cursor-text rounded-control text-start wrap-break-word hover:bg-foreground/5" onClick={() => setEditing(true)}>
              {name}
            </button>
          )
        : <span className="wrap-break-word text-muted-foreground">{name}</span>}
    </h3>
  )
}

function CheckItemRow({
  item,
  isFirst,
  isLast,
  others,
  edits,
  onStep,
  onMoveTo,
  onDeleted,
}: Readonly<{
  item: CheckItem
  isFirst: boolean
  isLast: boolean
  others: ChecklistData[]
  edits: ChecklistEdits
  onStep: (by: -1 | 1) => void
  onMoveTo: (checklist: ChecklistData) => void
  onDeleted: () => void
}>) {
  const [renaming, setRenaming] = useState(false)
  const afterCloseRef = useRef<() => void>(undefined)
  const pending = item.pending === true

  return (
    <KanbanItem
      value={item.id}
      disabled={pending}
      render={<li />}
      className="group/item rounded-control data-[dragging=true]:bg-foreground/9 data-[dragging=true]:*:opacity-0"
    >
      <div className="flex min-h-control items-center gap-1 pe-1">
        {pending
          ? <span className="w-6 shrink-0" />
          : (
              <KanbanItemHandle cursor={false} render={<button type="button" />} className={cn(GRIP_CLASS, "focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/item:opacity-100")}>
                <Icon icon={DragDropVerticalIcon} />
                <span className="sr-only">{`Drag ${item.name}`}</span>
              </KanbanItemHandle>
            )}
        {renaming
          ? (
              <CheckItemNameInput
                name={item.name}
                onDone={(name) => {
                  if (name !== undefined && name !== item.name)
                    edits.onRenameItem(item.id, name)
                  setRenaming(false)
                }}
              />
            )
          : (
              <label className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5">
                <Checkbox checked={item.checked} disabled={pending} onCheckedChange={checked => edits.onToggleItem(item.id, checked)} />
                <span className={cn("min-w-0 text-card-title wrap-break-word", item.checked && "text-muted-foreground line-through")}>{item.name}</span>
              </label>
            )}
        {!pending && !renaming && (
          <DropdownMenu
            onOpenChangeComplete={(open) => {
              const after = afterCloseRef.current
              afterCloseRef.current = undefined
              if (!open)
                after?.()
            }}
          >
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className={HOVER_REVEAL_CLASS} />}>
              <Icon icon={MoreHorizontalIcon} />
              <span className="sr-only">{`Actions for ${item.name}`}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  afterCloseRef.current = () => setRenaming(true)
                }}
              >
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem disabled={isFirst} onClick={() => onStep(-1)}>Move up</DropdownMenuItem>
              <DropdownMenuItem disabled={isLast} onClick={() => onStep(1)}>Move down</DropdownMenuItem>
              {others.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuGroupLabel>Move to</DropdownMenuGroupLabel>
                    {others.map(other => (
                      <DropdownMenuItem key={other.id} onClick={() => onMoveTo(other)}>{other.name}</DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  afterCloseRef.current = onDeleted
                }}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </KanbanItem>
  )
}

function CheckItemNameInput({ name, onDone }: Readonly<{ name: string, onDone: (name: string | undefined) => void }>) {
  const cancelledRef = useRef(false)
  return (
    <Input
      aria-label={`Rename ${name}`}
      ref={focusOnMount}
      defaultValue={name}
      maxLength={CHECK_ITEM_NAME_MAX_LENGTH}
      onFocus={event => event.currentTarget.select()}
      onBlur={(event) => {
        const parsed = createCheckItemSchema.shape.name.safeParse(event.currentTarget.value)
        onDone(!cancelledRef.current && parsed.success
          ? parsed.data
          : undefined)
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault()
          event.currentTarget.blur()
        }
        else if (event.key === "Escape") {
          event.preventDefault()
          cancelledRef.current = true
          event.currentTarget.blur()
        }
      }}
      className="h-control-sm flex-1"
    />
  )
}

function ChecklistNameForm({
  schema,
  onSubmit,
  onCancel,
}: Readonly<{
  schema: z.ZodType<string, string>
  onSubmit: (name: string) => void
  onCancel: () => void
}>) {
  const errorId = useId()
  const form = useForm({
    resolver: zodResolver(z.object({ name: schema })),
    defaultValues: { name: "Checklist" },
  })
  const { field, fieldState } = useController({ control: form.control, name: "name" })
  const error = fieldState.error?.message
  const submit = form.handleSubmit(({ name }) => onSubmit(name))

  return (
    <form noValidate className="flex flex-col gap-card-gap" onSubmit={event => void submit(event)}>
      <Input
        {...field}
        ref={(element) => {
          field.ref(element)
          element?.focus()
        }}
        aria-label="Checklist name"
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error === undefined
          ? undefined
          : errorId}
        maxLength={NAME_MAX_LENGTH}
        onFocus={event => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault()
            onCancel()
          }
        }}
      />
      {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
      <div className="flex gap-2">
        <Button type="submit">Add checklist</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

function goesWithIt(count: number) {
  if (count === 0)
    return ""
  return `Its ${plural(count, "check item")} ${count === 1
    ? "goes"
    : "go"} with it. `
}

function ConfirmDelete({
  open,
  checklist,
  onConfirm,
  onOpenChange,
  onClosed,
}: Readonly<{
  open: boolean
  checklist: ChecklistData
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
  onClosed: () => void
}>) {
  const count = checklist.items.length
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen)
          onClosed()
      }}
    >
      <DialogContent className="gap-3 sm:max-w-100">
        <DialogTitle className="pe-8">{`Delete ${checklist.name}?`}</DialogTitle>
        <DialogDescription>
          {`${goesWithIt(count)}You can't undo this.`}
        </DialogDescription>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm}>Delete checklist</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function readDropAnimation(): DropAnimation | null {
  if (prefersReducedMotion())
    return null
  return {
    duration: milliseconds(cssVar("--duration-base")),
    easing: cssVar("--ease-enter"),
  }
}
