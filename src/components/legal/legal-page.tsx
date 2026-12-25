import type { LegalDocument, LegalVersion } from "@/types/legal"
import Link from "next/link"
import { LegalFooter } from "@/components/legal/legal-footer"
import { linkClassName } from "@/components/ui/button"
import { LEGAL_CONTACT } from "@/lib/legal/contact"
import { formatEffectiveDate, replacedOn, versionHref } from "@/lib/legal/versions"

type LegalBlock = LegalVersion["sections"][number]["blocks"][number]

type LegalPageProps = Readonly<{
  document: LegalDocument
  version: LegalVersion
}>

export function LegalPage({ document, version }: LegalPageProps) {
  return (
    <div className="min-h-svh">
      <header className="border-b px-6 py-3">
        <Link href="/" className="text-title">Laneway</Link>
      </header>
      <div className="mx-auto flex max-w-240 gap-10 px-6 py-10">
        <nav aria-label="Contents" className="sticky top-6 w-52 shrink-0 self-start max-md:hidden">
          <p className="mb-2 text-meta text-muted-foreground">On this page</p>
          <ol className="flex flex-col gap-1.5 text-body">
            {version.sections.map(section => (
              <li key={section.id}><a href={`#${section.id}`} className="hover:underline">{section.heading}</a></li>
            ))}
          </ol>
        </nav>
        <main className="max-w-[68ch] min-w-0 flex-1">
          <h1 className="text-display text-balance">{document.title}</h1>
          <VersionLine document={document} version={version} />
          {version.intro.map(paragraph => <p key={paragraph} className="mt-4 text-body">{paragraph}</p>)}
          {version.sections.map(section => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="mt-section-gap scroll-mt-6">
              <h2 id={`${section.id}-heading`} className="text-title">{section.heading}</h2>
              {section.blocks.map(block => <Block key={blockKey(block)} block={block} />)}
            </section>
          ))}
          <p className="mt-section-gap text-body">
            Questions:
            {" "}
            <a className={linkClassName} href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>
          </p>
          <LegalFooter />
        </main>
      </div>
    </div>
  )
}

function VersionLine({ document, version }: LegalPageProps) {
  const until = replacedOn(document, version)
  if (until !== undefined) {
    return (
      <div className="mt-3 text-body text-muted-foreground">
        <p>{`In effect from ${formatEffectiveDate(version.effective)} until ${formatEffectiveDate(until)}. This version is no longer in effect.`}</p>
        <Link className={linkClassName} href={document.path}>{`Read the current ${document.title}`}</Link>
      </div>
    )
  }
  const earlier = document.versions.slice(1)
  return (
    <div className="mt-3 text-body text-muted-foreground">
      <p>{`In effect from ${formatEffectiveDate(version.effective)}.`}</p>
      {earlier.length > 0 && (
        <details aria-label="Earlier versions" className="mt-1">
          <summary className="cursor-pointer underline underline-offset-4">Earlier versions</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {earlier.map(old => (
              <li key={old.effective}>
                <Link className={linkClassName} href={versionHref(document, old)}>{`In effect from ${formatEffectiveDate(old.effective)}`}</Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function Block({ block }: Readonly<{ block: LegalBlock }>) {
  if (typeof block === "string") {
    return <p className="mt-2 text-body">{block}</p>
  }
  return (
    <ul className="mt-2 flex list-disc flex-col gap-1 ps-5 text-body">
      {block.map(item => <li key={item}>{item}</li>)}
    </ul>
  )
}

function blockKey(block: LegalBlock): string {
  return typeof block === "string"
    ? block
    : block.join("\n")
}
