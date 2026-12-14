"use client"

import type { Placement } from "@/lib/board/placement"
import type { MoveDestination, MoveList } from "@/types/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { CardPlacementFields, moveSlots } from "@/components/board/card-placement-fields"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { useCoarsePointer } from "@/hooks/use-coarse-pointer"
import { cardPlacementSchema } from "@/lib/board-schemas"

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
  const form = useForm<MoveDestination>({
    resolver: zodResolver(cardPlacementSchema),
    defaultValues: { listId: from.listId, index: from.index },
  })

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-form-gap"
        onSubmit={(event) => {
          void form.handleSubmit(onSubmit)(event)
        }}
      >
        <CardPlacementFields lists={lists} slotsIn={moveSlots(from, lists)} />
        <Button type="submit" className="self-end">Move</Button>
      </form>
    </FormProvider>
  )
}
