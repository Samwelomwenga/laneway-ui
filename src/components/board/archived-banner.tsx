import { Button } from "@/components/ui/button"

type ArchivedBannerProps = Readonly<{
  onRestore?: () => void
  restoring?: boolean
}>

export function ArchivedBanner({ onRestore, restoring = false }: ArchivedBannerProps) {
  return (
    <div
      role="note"
      className="mx-list-gap flex flex-wrap items-center gap-2 rounded-card bg-secondary py-2 ps-4 pe-2 text-secondary-foreground"
    >
      <p className="min-w-0 flex-1 py-1 text-pretty">This board is archived. It's read-only until an admin restores it.</p>
      {onRestore && (
        <Button variant="secondary" disabled={restoring} onClick={onRestore}>
          {restoring
            ? "Restoring…"
            : "Restore"}
        </Button>
      )}
    </div>
  )
}
