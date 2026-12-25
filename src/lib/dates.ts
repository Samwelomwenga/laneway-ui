import type { CalendarDay } from "@/lib/card-fields"
import { tz } from "@date-fns/tz"
import { differenceInHours, differenceInMinutes, format } from "date-fns"

const DATE_TIME = "MMM d, h:mm a zzz"

const DATE = "MMM d, yyyy"

const ENTRY_TIME = "MMM d 'at' HH:mm"

/** Formats in `timeZone`, or in UTC when the zone is unknown, like `Dec 1, 3:30 PM GMT+3`. */
export function formatDateTimeIn(iso: string, timeZone: string): string {
  return formatIn(iso, DATE_TIME, timeZone)
}

/** Like `formatDateTimeIn`, without the time: `Dec 1, 2026`. */
export function formatDateIn(iso: string, timeZone: string): string {
  return formatIn(iso, DATE, timeZone)
}

export function formatDateInBrowserZone(iso: string): string {
  return format(iso, DATE)
}

/** Relative under a day, like `5 min ago`, else `Dec 3 at 14:05` in `timeZone`. */
export function formatEntryTime(iso: string, timeZone: string, now: Date): string {
  const minutes = differenceInMinutes(now, iso)
  if (minutes < 1)
    return "just now"
  if (minutes < 60)
    return `${minutes} min ago`
  const hours = differenceInHours(now, iso)
  if (hours < 24)
    return `${hours} hr ago`
  return formatIn(iso, ENTRY_TIME, timeZone)
}

export function calendarDayIn(iso: string | Date, timeZone: string): CalendarDay {
  return formatIn(iso, "yyyy-MM-dd", timeZone) as CalendarDay
}

function formatIn(iso: string | Date, pattern: string, timeZone: string): string {
  try {
    return format(iso, pattern, {
      in: tz(timeZone),
    })
  }
  catch {
    return format(iso, pattern, {
      in: tz("UTC"),
    })
  }
}
