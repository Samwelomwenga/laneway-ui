import type { CalendarDay } from "@/lib/card-fields"

export type TermsNotAccepted = {
  termsVersion: CalendarDay
  /** `null` means the user never accepted any terms. */
  acceptedTermsVersion: CalendarDay | null
}
