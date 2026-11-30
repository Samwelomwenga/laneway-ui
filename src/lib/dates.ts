import { tz } from "@date-fns/tz"
import { format } from "date-fns"

const DATE_TIME = "MMM d, h:mm a zzz"

/** Formats in `timeZone`, or in UTC when the zone is unknown, like `Dec 1, 3:30 PM GMT+3`. */
export function formatDateTimeIn(iso: string, timeZone: string): string {
  try {
    return format(iso, DATE_TIME, {
      in: tz(timeZone),
    })
  }
  catch {
    return format(iso, DATE_TIME, {
      in: tz("UTC"),
    })
  }
}
