import type { AttachmentEdits, LinkDraft, AttachmentTile as Tile, TileEdits, Uploads } from "@/types/attachments"
import { Add01Icon, Upload01Icon } from "@hugeicons/core-free-icons"
import { useId, useRef, useState } from "react"
import { AttachmentTile, UploadTile } from "@/components/attachments/attachment-tile"
import { LinkForm } from "@/components/attachments/link-form"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { acceptAttribute } from "@/lib/attachments"
import { cn } from "@/lib/utils"

const EMPTY_LINK: LinkDraft = { url: "", name: "" }

function carriesFiles(event: React.DragEvent) {
  return event.dataTransfer.types.includes("Files")
}

export function AttachmentsSection({ attachments, uploads, edits, tileEdits, onOpenFile }: Readonly<{
  attachments: Tile[]
  uploads?: Uploads
  edits?: AttachmentEdits
  tileEdits?: (tile: Tile) => TileEdits
  onOpenFile?: (tile: Tile) => void
}>) {
  const headingId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [linkDraft, setLinkDraft] = useState<LinkDraft>()
  const [dragging, setDragging] = useState(false)

  if (attachments.length === 0 && (uploads?.tiles.length ?? 0) === 0 && !edits)
    return null

  function addLink(link: LinkDraft) {
    setLinkDraft(undefined)
    void edits?.onAddLink(link).then((outcome) => {
      if (outcome === "failed")
        setLinkDraft(link)
    })
  }

  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-field-gap rounded-card", dragging && "outline-2 outline-offset-4 outline-ring outline-dashed")}
      {...(edits && {
        onDragOver: (event: React.DragEvent) => {
          if (!carriesFiles(event))
            return
          event.preventDefault()
          setDragging(true)
        },
        onDragLeave: (event: React.DragEvent) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDragging(false)
        },
        onDrop: (event: React.DragEvent) => {
          if (!carriesFiles(event))
            return
          event.preventDefault()
          setDragging(false)
          edits.onUpload([...event.dataTransfer.files])
        },
      })}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={headingId} className="text-heading">Attachments</h3>
        {edits && <span className="text-meta text-muted-foreground max-sm:hidden">Drop files here</span>}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
        {uploads?.tiles.map(upload => <UploadTile key={upload.id} upload={upload} uploads={uploads} />)}
        {attachments.map(tile => <AttachmentTile key={tile.id} tile={tile} edits={tileEdits?.(tile)} onOpenFile={onOpenFile} />)}
        {edits && (
          <li className="flex flex-col justify-center gap-1 rounded-card border-2 border-dashed p-2">
            <input
              ref={inputRef}
              type="file"
              multiple
              hidden
              accept={acceptAttribute()}
              aria-label="Upload files"
              onChange={(event) => {
                const files = [
                  ...(event.currentTarget.files ?? []),
                ]
                event.currentTarget.value = ""
                edits.onUpload(files)
              }}
            />
            <Button variant="ghost" className="justify-start" onClick={() => inputRef.current?.click()}>
              <Icon icon={Upload01Icon} />
              Upload
            </Button>
            <Button variant="ghost" className="justify-start" aria-expanded={linkDraft !== undefined} onClick={() => setLinkDraft(EMPTY_LINK)}>
              <Icon icon={Add01Icon} />
              Link
            </Button>
          </li>
        )}
      </ul>
      {edits && linkDraft && <LinkForm draft={linkDraft} onSubmit={addLink} onCancel={() => setLinkDraft(undefined)} />}
    </section>
  )
}
