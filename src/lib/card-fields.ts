import type { BoardCardData, ChecklistData } from "@/types/board"
import { format, parseISO } from "date-fns"

export function withCheckItemCounts(card: BoardCardData, checklists: readonly ChecklistData[]): BoardCardData {
  const checkItems = checklists.filter(checklist => !checklist.archived).flatMap(checklist => checklist.items)
  return {
    ...card,
    checkItemCount: checkItems.length,
    checkedItemCount: checkItems.filter(item => item.checked).length,
  }
}

export function withDueDate(card: BoardCardData, date: CalendarDay | undefined, today: CalendarDay): BoardCardData {
  const { due, ...rest } = card
  if (date === undefined)
    return rest
  const complete = due?.complete === true
  return {
    ...rest,
    due: { date, complete, overdue: !complete && date < today },
  }
}

export function withDueComplete(card: BoardCardData, complete: boolean, today: CalendarDay): BoardCardData {
  if (!card.due)
    return card
  return {
    ...card,
    due: { ...card.due, complete, overdue: !complete && card.due.date < today },
  }
}

export type CalendarDay = `${number}-${number}-${number}`

export function toCalendarDay(date: Date): CalendarDay {
  return format(date, "yyyy-MM-dd") as CalendarDay
}

export function fromCalendarDay(day: CalendarDay): Date {
  return parseISO(day)
}

export function dueText(due: NonNullable<BoardCardData["due"]>) {
  const date = format(fromCalendarDay(due.date), "MMM d, yyyy")
  if (due.complete === true)
    return `${date}, complete`
  if (due.overdue === true)
    return `${date}, overdue`
  return date
}
