"use client"

import type { Placement } from "@/lib/board/placement"
import type { MoveDestination, MoveList } from "@/types/board"
import { useState } from "react"
import { CardPlacementFields, moveSlots } from "@/components/board/card-placement-fields"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { useCoarsePointer } from "@/hooks/use-coarse-pointer"

type MoveCardPanelProps = Readonly<{
  open: boolean
  cardTitle: string
  from: Placement
  lists: MoveList[]
  anchor: HTMLElement | null
  onSubmit: (to: MoveDestination) => void
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  finalFocus: () => HTMLElement | boolean | null
}>

export function MoveCardPanel({ open, cardTitle, from, lists, anchor, onSubmit, onOpenChange, onClosed, finalFocus }: MoveCardPanelProps) {
  const coarse = useCoarsePointer()
  const title = `Move ${cardTitle}`
  const form = <MoveCardForm from={from} lists={lists} onSubmit={onSubmit} />
  const onOpenChangeComplete = (isOpen: boolean) => {
    if (!isOpen)
      onClosed()
  }

  if (coarse) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
        <SheetContent finalFocus={finalFocus}>
          <SheetTitle>{title}</SheetTitle>
          {form}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
      <PopoverContent anchor={anchor} finalFocus={finalFocus}>
        <PopoverTitle>{title}</PopoverTitle>
        {form}
      </PopoverContent>
    </Popover>
  )
}

function MoveCardForm({ from, lists, onSubmit }: Readonly<{ from: Placement, lists: MoveList[], onSubmit: (to: MoveDestination) => void }>) {
  const [to, setTo] = useState<MoveDestination>({ listId: from.listId, index: from.index })

  return (
    <form
      className="flex flex-col gap-form-gap"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(to)
      }}
    >
      <CardPlacementFields lists={lists} value={to} onChange={setTo} slotsIn={moveSlots(from, lists)} />
      <Button type="submit" className="self-end">Move</Button>
    </form>
  )
}
