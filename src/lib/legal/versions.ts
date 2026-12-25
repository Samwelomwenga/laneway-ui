import type { CalendarDay } from "@/lib/card-fields"
import type { LegalDocument, LegalVersion, TermsVersion } from "@/types/legal"
import { format } from "date-fns"
import { fromCalendarDay } from "@/lib/card-fields"
import { PRIVACY } from "@/lib/legal/privacy"
import { TERMS } from "@/lib/legal/terms"

/** laneway-api's `LegalVersions.Terms`. Sign-up and the accept screen send it, and e2e checks the two match. */
export const TERMS_VERSION = TERMS.versions[0].effective

/** laneway-api's `LegalVersions.PrivacyPolicy`. e2e checks the two match. */
export const PRIVACY_VERSION = PRIVACY.versions[0].effective

export function versionHref(document: LegalDocument, version: LegalVersion): string {
  return `${document.path}/${version.effective}`
}

export function findVersion<V extends LegalVersion>(document: LegalDocument<V>, effective: string): V | undefined {
  return document.versions.find(version => version.effective === effective)
}

export function replacedOn(document: LegalDocument, version: LegalVersion): CalendarDay | undefined {
  const index = document.versions.indexOf(version)
  return index > 0
    ? document.versions[index - 1]?.effective
    : undefined
}

export function changesSince(terms: LegalDocument<TermsVersion>, accepted: CalendarDay | null): readonly string[] {
  const [current] = terms.versions
  return accepted === null
    ? current.whatChanged
    : terms.versions.filter(version => version.effective > accepted).flatMap(version => version.whatChanged)
}

export function formatEffectiveDate(day: CalendarDay): string {
  return format(fromCalendarDay(day), "MMMM d, yyyy")
}
