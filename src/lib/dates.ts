import type { CalendarDay } from "@/lib/card-fields"
import { tz } from "@date-fns/tz"
import { format } from "date-fns"

const DATE_TIME = "MMM d, h:mm a zzz"

const DATE = "MMM d, yyyy"

/** Formats in `timeZone`, or in UTC when the zone is unknown, like `Dec 1, 3:30 PM GMT+3`. */
export function formatDateTimeIn(iso: string, timeZone: string): string {
  return formatIn(iso, DATE_TIME, timeZone)
}

/** Like `formatDateTimeIn`, without the time: `Dec 1, 2026`. */
export function formatDateIn(iso: string, timeZone: string): string {
  return formatIn(iso, DATE, timeZone)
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
