"use client"

import type { Placement } from "@/lib/board/placement"
import type { MoveDestination, MoveList } from "@/types/board"
import { Controller, useFormContext, useWatch } from "react-hook-form"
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
  slotsIn: SlotsIn
}>

export function CardPlacementFields({ lists, slotsIn }: CardPlacementFieldsProps) {
  const { control, setValue } = useFormContext<MoveDestination>()
  const listId = useWatch({ control, name: "listId" })
  const listItems = lists.map(list => ({ value: list.id, label: list.name }))
  const { count, current } = slotsIn(listId)
  const positions = Array.from({ length: count }, (_, position) => ({
    value: position,
    label: position === current
      ? `${position + 1} (current)`
      : String(position + 1),
  }))

  return (
    <>
      <Controller
        control={control}
        name="listId"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid || undefined}>
            <FieldLabel htmlFor={field.name}>List</FieldLabel>
            <Select
              items={listItems}
              value={field.value}
              onValueChange={(next) => {
                if (next === null)
                  return
                field.onChange(next)
                setValue("index", slotsIn(next).start)
              }}
            >
              <SelectTrigger id={field.name} aria-invalid={fieldState.invalid || undefined} />
              <SelectContent>
                {listItems.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <FieldError>{fieldState.error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        control={control}
        name="index"
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor={field.name}>Position</FieldLabel>
            <Select
              items={positions}
              value={field.value}
              onValueChange={next => next !== null && field.onChange(next)}
            >
              <SelectTrigger id={field.name} />
              <SelectContent>
                {positions.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        )}
      />
    </>
  )
}
