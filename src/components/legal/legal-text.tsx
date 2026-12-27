import type { LegalVersion } from "@/types/legal"

type LegalBlock = LegalVersion["sections"][number]["blocks"][number]

type LegalTextProps = Readonly<{
  version: LegalVersion
  headingLevel: 2 | 3
}>

export function LegalText({ version, headingLevel }: LegalTextProps) {
  const Heading = `h${headingLevel}` as const
  return (
    <>
      {version.intro.map(paragraph => <p key={paragraph} className="mt-4 text-body">{paragraph}</p>)}
      {version.sections.map(section => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="mt-section-gap scroll-mt-6">
          <Heading
            id={`${section.id}-heading`}
            className={headingLevel === 2
              ? "text-title"
              : "text-heading"}
          >
            {section.heading}
          </Heading>
          {section.blocks.map(block => <Block key={blockKey(block)} block={block} />)}
        </section>
      ))}
    </>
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
