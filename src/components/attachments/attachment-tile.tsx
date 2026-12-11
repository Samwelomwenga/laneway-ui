import type { AttachmentExtension } from "@/lib/attachments"
import type { AttachmentTile as Tile } from "@/types/attachments"
import {
  Csv01Icon,
  Doc01Icon,
  File01Icon,
  Image01Icon,
  Link01Icon,
  Pdf01Icon,
  Ppt01Icon,
  Txt01Icon,
  Xls01Icon,
  Zip01Icon,
} from "@hugeicons/core-free-icons"
import { ApiImage } from "@/components/api-image"
import { Icon } from "@/components/icon"
import { contentUrl } from "@/lib/api/attachments"
import { extensionOf, KIB, MIB } from "@/lib/attachments"

type IconData = React.ComponentProps<typeof Icon>["icon"]

const ICONS: Partial<Record<AttachmentExtension, IconData>> = {
  pdf: Pdf01Icon,
  doc: Doc01Icon,
  docx: Doc01Icon,
  odt: Doc01Icon,
  xls: Xls01Icon,
  xlsx: Xls01Icon,
  ods: Xls01Icon,
  csv: Csv01Icon,
  ppt: Ppt01Icon,
  pptx: Ppt01Icon,
  odp: Ppt01Icon,
  zip: Zip01Icon,
  txt: Txt01Icon,
  md: Txt01Icon,
}

function fileIcon(tile: Extract<Tile, { kind: "file" }>) {
  if (tile.image)
    return Image01Icon
  return ICONS[extensionOf(tile.fileName) as AttachmentExtension] ?? File01Icon
}

function fileSize(bytes: number) {
  return bytes >= MIB
    ? `${(bytes / MIB).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / KIB))} KB`
}

function TypeIcon({ icon }: Readonly<{ icon: IconData }>) {
  return (
    <span className="flex size-full items-center justify-center text-muted-foreground">
      <Icon icon={icon} />
    </span>
  )
}

const opener = "truncate text-meta font-semibold outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"

export function AttachmentTile({ tile, onOpenFile }: Readonly<{
  tile: Tile
  onOpenFile?: (tile: Tile) => void
}>) {
  return (
    <li data-attachment={tile.kind} className="relative flex flex-col overflow-hidden rounded-card bg-card shadow-card">
      <div className="relative aspect-video w-full bg-muted">
        {tile.kind === "file" && tile.image
          ? (
              <ApiImage
                attachmentId={tile.id}
                alt=""
                fill
                sizes="10rem"
                className="object-cover"
                fallback={<TypeIcon icon={File01Icon} />}
              />
            )
          : (
              <TypeIcon icon={tile.kind === "link"
                ? Link01Icon
                : fileIcon(tile)}
              />
            )}
      </div>
      <div className="flex flex-col gap-1 p-2">
        {tile.kind === "link"
          ? <a href={tile.url} target="_blank" rel="noopener noreferrer" className={opener}>{tile.name}</a>
          : (
              <a
                href={contentUrl(tile.id)}
                className={opener}
                onClick={(event) => {
                  if (!onOpenFile || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                    return
                  event.preventDefault()
                  onOpenFile(tile)
                }}
              >
                {tile.name}
              </a>
            )}
        <span className="text-meta text-muted-foreground">
          {tile.kind === "link"
            ? "Link"
            : fileSize(tile.bytes)}
        </span>
      </div>
    </li>
  )
}
