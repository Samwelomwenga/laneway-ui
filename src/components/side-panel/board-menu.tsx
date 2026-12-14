import type { BoardMenuRow } from "@/types/side-panel"
import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"

type BoardMenuProps = Readonly<{
  rows: BoardMenuRow[]
  onOpen: (id: string) => void
  jobs?: React.ReactNode
}>

export function BoardMenu({ rows, onOpen, jobs }: BoardMenuProps) {
  return (
    <>
      {jobs}
      <ul className="flex flex-col px-3 pt-2 pb-6">
        {rows.map(row => (
          <li key={row.id}>
            <Button variant="ghost" className="w-full justify-start gap-3 px-3" onClick={() => onOpen(row.id)}>
              <Icon icon={row.icon} />
              <span className="min-w-0 flex-1 text-start">{row.label}</span>
              <Icon icon={ArrowRight01Icon} className="text-muted-foreground" />
            </Button>
          </li>
        ))}
      </ul>
    </>
  )
}
