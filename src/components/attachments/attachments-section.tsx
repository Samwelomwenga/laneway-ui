import type { AttachmentTile as Tile } from "@/types/attachments"
import { useId } from "react"
import { AttachmentTile } from "@/components/attachments/attachment-tile"

export function AttachmentsSection({ attachments, onOpenFile }: Readonly<{
  attachments: Tile[]
  onOpenFile?: (tile: Tile) => void
}>) {
  const headingId = useId()
  if (attachments.length === 0)
    return null
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-field-gap">
      <h3 id={headingId} className="text-heading">Attachments</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
        {attachments.map(tile => <AttachmentTile key={tile.id} tile={tile} onOpenFile={onOpenFile} />)}
      </ul>
    </section>
  )
}
