"use client"

import type { ArchivedCardBarProps } from "@/components/card-detail/archived-card-bar"
import type { Placement } from "@/lib/board/placement"
import type { AttachmentTile, Uploads } from "@/types/attachments"
import type { BoardCardData, BoardLabel, CardEdits, ChecklistData, DescriptionState, MoveDestination, MoveList } from "@/types/board"
import { useRef, useState } from "react"
import { ApiImage } from "@/components/api-image"
import { AttachmentsSection } from "@/components/attachments/attachments-section"
import { CoverPopover } from "@/components/attachments/cover-popover"
import { MoveCardPanel } from "@/components/board/move-card-panel"
import { ArchivedCardBar } from "@/components/card-detail/archived-card-bar"
import { Checklists } from "@/components/card-detail/checklists"
import { DescriptionField } from "@/components/card-detail/description-field"
import { DueDateField } from "@/components/card-detail/due-date-field"
import { LabelEditor } from "@/components/card-detail/label-editor"
import { LabelPicker } from "@/components/card-detail/label-picker"
import { ReadOnlyChecklists, ReadOnlyDueDate, ReadOnlyLabels } from "@/components/card-detail/read-only-fields"
import { TitleField } from "@/components/card-detail/title-field"
import { Mascot } from "@/components/mascot"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

const floatOnCover = "absolute end-2 bottom-2 shadow-card"

const floatWhileImageShows = "group-has-[img]/cover:absolute group-has-[img]/cover:end-2 group-has-[img]/cover:bottom-2 group-has-[img]/cover:shadow-card"

type CardDetailProps = Readonly<CardEdits & {
  open: boolean
  card: BoardCardData | undefined
  description: DescriptionState
  checklists: ChecklistData[]
  attachments: AttachmentTile[]
  uploads?: Uploads
  onOpenFile?: (tile: AttachmentTile) => void
  placement: Placement | undefined
  lists: MoveList[]
  boardLabels: BoardLabel[]
  archived?: ArchivedCardBarProps & { listName: string }
  conversation: React.ReactNode
  /** Dialogs that open over the card. They render inside its popup, so Base UI nests them. */
  children?: React.ReactNode
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  finalFocus: () => HTMLElement | null
}>

export function CardDetail({ open, card, conversation, children, onOpenChange, onClosed, finalFocus, ...detail }: CardDetailProps) {
  const checklistDraggingRef = useRef(false)
  const popupRef = useRef<HTMLDivElement>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        // Base UI closes on an Escape that a field already handled, and hears Escape before dnd-kit cancels a checklist drag.
        const escapeHandledInside = details.reason === "escape-key" && (details.event.defaultPrevented || checklistDraggingRef.current)
        const pressOnToast = details.reason === "outside-press" && details.event.target instanceof Element && details.event.target.closest("[data-slot=toast]") !== null
        if (!next && (escapeHandledInside || pressOnToast)) {
          details.cancel()
          return
        }
        onOpenChange(next)
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen)
          onClosed()
      }}
    >
      <DialogContent
        ref={popupRef}
        initialFocus={popupRef}
        finalFocus={finalFocus}
        onKeyDown={(event) => {
          // Base UI's popup stops arrow keys from propagating, and dnd-kit reads them on the document.
          if (checklistDraggingRef.current)
            event.preventBaseUIHandler()
        }}
        className={card
          ? "gap-0 p-0 sm:p-0 md:h-[min(52rem,calc(100dvh-2rem))] md:max-w-240 md:overflow-hidden"
          : "gap-section-gap"}
        closeClassName={cn(card?.cover && "bg-popover shadow-card md:bg-transparent md:shadow-none")}
      >
        {card
          ? (
              <div className="grid shrink-0 md:h-full md:min-h-0 md:shrink md:grid-cols-[minmax(0,1fr)_22rem] md:grid-rows-[minmax(0,1fr)]">
                <ScrollArea className="min-h-0 min-w-0 md:h-full">
                  <div className="flex min-w-0 flex-col gap-section-gap p-4 sm:p-7">
                    <CardSections
                      card={card}
                      {...detail}
                      onChecklistDraggingChange={(dragging) => {
                        checklistDraggingRef.current = dragging
                      }}
                    />
                  </div>
                </ScrollArea>
                {conversation}
              </div>
            )
          : <NoCardHere onBack={() => onOpenChange(false)} />}
        {children}
      </DialogContent>
    </Dialog>
  )
}

type CardSectionsProps = Readonly<Omit<CardDetailProps, "open" | "conversation" | "children" | "onOpenChange" | "onClosed" | "finalFocus"> & {
  card: BoardCardData
  onChecklistDraggingChange: (dragging: boolean) => void
}>

function CardSections({
  card,
  description,
  checklists,
  attachments,
  uploads,
  attachmentEdits,
  tileEdits,
  coverEdits,
  onOpenFile,
  placement,
  lists,
  boardLabels,
  archived,
  onRename,
  onDescriptionChange,
  onDueChange,
  onDueCompleteChange,
  onToggleLabel,
  labelEdits,
  checklistEdits,
  onMove,
  onCopy,
  onChecklistDraggingChange,
}: CardSectionsProps) {
  const moveButtonRef = useRef<HTMLButtonElement>(null)
  const coverTriggerRef = useRef<HTMLButtonElement>(null)
  const pendingMoveRef = useRef<MoveDestination>(undefined)
  const [moveOpen, setMoveOpen] = useState(false)
  const listName = archived?.listName ?? lists.find(list => list.id === placement?.listId)?.name

  function finishMove() {
    const to = pendingMoveRef.current
    pendingMoveRef.current = undefined
    if (onMove && placement && to && (to.listId !== placement.listId || to.index !== placement.index))
      onMove(card, placement, to)
  }

  const coverPopover = (className?: string) => coverEdits && (
    <CoverPopover
      cover={card.cover}
      images={attachments.filter(tile => tile.kind === "file" && tile.image && tile.pending !== true)}
      edits={coverEdits}
      className={className}
      triggerRef={coverTriggerRef}
    />
  )

  return (
    <>
      {card.cover && (
        <div className="group/cover relative">
          <DetailCover cover={card.cover} />
          {coverPopover(card.cover.kind === "color"
            ? floatOnCover
            : floatWhileImageShows)}
        </div>
      )}
      {archived && <ArchivedCardBar title={card.title} {...archived} />}
      <header className="flex flex-col items-start gap-1 pe-8">
        <DialogTitle className={cn(onRename && "sr-only")}>{card.title}</DialogTitle>
        {onRename && <TitleField title={card.title} onRename={onRename} />}
        <DialogDescription>{`In the ${listName} list`}</DialogDescription>
        {(onMove || onCopy) && (
          <div className="mt-2 flex gap-2">
            {onMove && (
              <Button ref={moveButtonRef} variant="secondary" onClick={() => setMoveOpen(true)}>
                Move…
              </Button>
            )}
            {onCopy && <Button variant="secondary" onClick={onCopy}>Copy…</Button>}
          </div>
        )}
      </header>
      {!card.cover && coverPopover("-mt-4 self-start")}
      {onMove && placement && (
        <MoveCardPanel
          open={moveOpen}
          cardTitle={card.title}
          from={placement}
          lists={lists}
          anchor={moveButtonRef.current}
          onSubmit={(to) => {
            pendingMoveRef.current = to
            setMoveOpen(false)
          }}
          onOpenChange={setMoveOpen}
          onClosed={finishMove}
          finalFocus={() => moveButtonRef.current}
        />
      )}
      {onToggleLabel
        ? (
            <LabelPicker
              labels={boardLabels}
              picked={card.labels ?? []}
              onToggle={onToggleLabel}
              action={labelEdits && <LabelEditor labels={boardLabels} {...labelEdits} />}
            />
          )
        : <ReadOnlyLabels labels={card.labels ?? []} />}
      {onDueChange
        ? <DueDateField due={card.due} onChange={onDueChange} onCompleteChange={onDueCompleteChange} />
        : <ReadOnlyDueDate due={card.due} />}
      <DescriptionField description={description} onChange={onDescriptionChange} />
      {checklistEdits
        ? <Checklists checklists={checklists} edits={checklistEdits} onDraggingChange={onChecklistDraggingChange} />
        : <ReadOnlyChecklists checklists={checklists} />}
      <AttachmentsSection
        attachments={attachments}
        uploads={uploads}
        edits={attachmentEdits}
        tileEdits={tileEdits}
        onOpenFile={onOpenFile}
      />
    </>
  )
}

function NoCardHere({ onBack }: Readonly<{ onBack: () => void }>) {
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <Mascot expression="puzzled" size="small" />
      <DialogTitle>No card here</DialogTitle>
      <DialogDescription>It may have been deleted, or it lives on another board.</DialogDescription>
      <Button variant="secondary" className="mt-2" onClick={onBack}>Back to the board</Button>
    </div>
  )
}

function DetailCover({ cover }: Readonly<{ cover: NonNullable<BoardCardData["cover"]> }>) {
  const bleed = "-mx-4 -mt-4 shrink-0 overflow-hidden sm:-mx-7 sm:-mt-7 sm:rounded-t-popover md:rounded-none"
  if (cover.kind === "color") {
    return (
      <div
        data-color={cover.color}
        className={cn(bleed, "h-10 bg-label-strong shadow-[inset_0_-1px_0_var(--label-ring)]")}
      />
    )
  }
  return (
    <div className={cn(bleed, "relative hidden aspect-video max-h-48 has-[img]:block")}>
      <ApiImage attachmentId={cover.attachmentId} alt="" fill sizes="35rem" className="object-cover object-center" />
    </div>
  )
}
