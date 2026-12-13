"use client"

import type { Placement } from "@/lib/board/placement"
import type { MoveDestination, MoveList } from "@/types/board"
import { useId } from "react"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"

type ListSlots = { count: number, start: number, current?: number }

type SlotsIn = (listId: string) => ListSlots

function cardCount(lists: MoveList[], listId: string) {
  return lists.find(list => list.id === listId)?.count ?? 0
}

export function moveSlots(from: Placement, lists: MoveList[]): SlotsIn {
  return (listId) => {
    const count = cardCount(lists, listId)
    const slotAtEnd = count
    const ownListLosesTheCard = listId === from.listId
    return ownListLosesTheCard
      ? { count, start: from.index, current: from.index }
      : { count: count + 1, start: slotAtEnd }
  }
}

export function copySlots(from: Placement, lists: MoveList[]): SlotsIn {
  return (listId) => {
    const count = cardCount(lists, listId)
    const slotAfterSource = from.index + 1
    const slotAtEnd = count
    return {
      count: count + 1,
      start: listId === from.listId
        ? slotAfterSource
        : slotAtEnd,
    }
  }
}

type CardPlacementFieldsProps = Readonly<{
  lists: MoveList[]
  value: MoveDestination
  onChange: (next: MoveDestination) => void
  slotsIn: SlotsIn
  listError?: string
}>

export function CardPlacementFields({ lists, value, onChange, slotsIn, listError }: CardPlacementFieldsProps) {
  const listFieldId = useId()
  const positionFieldId = useId()
  const listItems = lists.map(list => ({ value: list.id, label: list.name }))
  const { count, current } = slotsIn(value.listId)
  const positions = Array.from({ length: count }, (_, position) => ({
    value: position,
    label: position === current
      ? `${position + 1} (current)`
      : String(position + 1),
  }))

  return (
    <>
      <Field data-invalid={listError !== undefined || undefined}>
        <FieldLabel htmlFor={listFieldId}>List</FieldLabel>
        <Select
          items={listItems}
          value={value.listId}
          onValueChange={next => next !== null && onChange({ listId: next, index: slotsIn(next).start })}
        >
          <SelectTrigger id={listFieldId} aria-invalid={listError !== undefined || undefined} />
          <SelectContent>
            {listItems.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <FieldError>{listError}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={positionFieldId}>Position</FieldLabel>
        <Select
          items={positions}
          value={value.index}
          onValueChange={next => next !== null && onChange({ ...value, index: next })}
        >
          <SelectTrigger id={positionFieldId} />
          <SelectContent>
            {positions.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
    </>
  )
}
