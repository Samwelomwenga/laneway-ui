import type { CalendarDay } from "@/lib/card-fields"

export type TermsNotAccepted = {
  termsVersion: CalendarDay
  /** laneway-api v0.2.0 leaves it out. `null` means the user never accepted any terms. */
  acceptedTermsVersion?: CalendarDay | null
}
