import { addDays, format } from "date-fns"

export function inTwoWeeks(): string {
  return format(addDays(new Date(), 14), "MMM d, yyyy")
}
