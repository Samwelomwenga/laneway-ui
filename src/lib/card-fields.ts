import type { BoardCardData, CheckItem } from "@/components/board/board-types"
import { format, parseISO } from "date-fns"

export function withCheckItems(card: BoardCardData, checkItems: CheckItem[]): BoardCardData {
  const { checklist: _, checkItems: __, ...rest } = card
  if (checkItems.length === 0)
    return rest
  return {
    ...rest,
    checkItems,
    checklist: { checked: checkItems.filter(item => item.checked).length, total: checkItems.length },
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
