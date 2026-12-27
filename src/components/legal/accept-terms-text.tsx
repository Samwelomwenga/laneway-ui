import type { CalendarDay } from "@/lib/card-fields"
import type { LegalDocument, TermsVersion } from "@/types/legal"
import { LegalText } from "@/components/legal/legal-text"
import { changesSince, formatEffectiveDate } from "@/lib/legal/versions"

type AcceptTermsTextProps = Readonly<{
  terms: LegalDocument<TermsVersion>
  acceptedVersion: CalendarDay | null
}>

export function AcceptTermsText({ terms, acceptedVersion }: AcceptTermsTextProps) {
  const current = terms.versions[0]
  const changes = changesSince(terms, acceptedVersion)
  return (
    <>
      <p className="mt-2 max-w-[68ch] text-body text-muted-foreground">
        {[
          `New terms took effect on ${formatEffectiveDate(current.effective)}.`,
          ...(acceptedVersion === null
            ? []
            : [`You accepted the ones from ${formatEffectiveDate(acceptedVersion)}.`]),
          "Accept the new terms to keep using Laneway.",
        ].join(" ")}
      </p>
      {changes.length > 0 && (
        <>
          <h2 id="what-changed" className="mt-section-gap text-heading">What changed</h2>
          <ul aria-labelledby="what-changed" className="mt-2 flex max-w-[68ch] list-disc flex-col gap-1 ps-5 text-body">
            {changes.map(change => <li key={change}>{change}</li>)}
          </ul>
        </>
      )}
      <section
        aria-labelledby="new-terms"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Safari doesn't make a scroll box focusable on its own, so its text can't be scrolled by keyboard.
        tabIndex={0}
        className="mt-section-gap h-80 overflow-y-auto rounded-card border bg-background p-5 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <h2 id="new-terms" className="text-title">{terms.title}</h2>
        <LegalText version={current} headingLevel={3} />
      </section>
    </>
  )
}
