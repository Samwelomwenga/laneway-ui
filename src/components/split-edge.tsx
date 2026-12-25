import { LegalFooter } from "@/components/legal/legal-footer"
import { Mascot } from "@/components/mascot"

type SplitEdgeProps = Readonly<{
  eyebrow: string
  headline: string
  children: React.ReactNode
}>

export function SplitEdge({ eyebrow, headline, children }: SplitEdgeProps) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section className="@container flex flex-col px-4 py-6 lg:px-10">
        <p className="text-title">Laneway</p>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8 lg:max-w-md">
          <Mascot expression="neutral" size="hero" className="mb-4 self-center lg:hidden" />
          {children}
        </div>
        <LegalFooter />
      </section>
      <aside className="@container sticky top-0 flex h-svh flex-col rounded-l-popover bg-accent p-10 max-lg:hidden">
        <p className="text-meta tracking-[0.12em] text-muted-foreground uppercase">{eyebrow}</p>
        <p className="mt-3 max-w-[22ch] text-display text-balance text-accent-foreground">{headline}</p>
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <Mascot expression="neutral" size="panel" />
        </div>
        <p className="max-w-[40ch] text-body text-muted-foreground">A list for each stage, a card for each task. Drag the card when the work moves.</p>
      </aside>
    </main>
  )
}
