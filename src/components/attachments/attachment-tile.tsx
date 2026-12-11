import type { AttachmentExtension } from "@/lib/attachments"
import type { AttachmentTile as Tile, TileEdits, UploadTile as Upload, Uploads } from "@/types/attachments"
import {
  Csv01Icon,
  Doc01Icon,
  File01Icon,
  Image01Icon,
  Link01Icon,
  MoreHorizontalIcon,
  Pdf01Icon,
  Ppt01Icon,
  Txt01Icon,
  Xls01Icon,
  Zip01Icon,
} from "@hugeicons/core-free-icons"
import { useId, useRef, useState } from "react"
import { ApiImage } from "@/components/api-image"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { contentUrl } from "@/lib/api/attachments"
import { extensionOf, KIB, MIB } from "@/lib/attachments"
import { ATTACHMENT_NAME_MAX_LENGTH, attachmentNameSchema } from "@/lib/board-schemas"
import { cn } from "@/lib/utils"

type IconData = React.ComponentProps<typeof Icon>["icon"]

const ICONS: Partial<Record<AttachmentExtension, IconData>> = {
  png: Image01Icon,
  jpg: Image01Icon,
  jpeg: Image01Icon,
  gif: Image01Icon,
  webp: Image01Icon,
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

function iconForFile(fileName: string) {
  return ICONS[extensionOf(fileName) as AttachmentExtension] ?? File01Icon
}

function fileIcon(tile: Extract<Tile, { kind: "file" }>) {
  return tile.image
    ? Image01Icon
    : iconForFile(tile.fileName)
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

function Thumbnail({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="relative aspect-video w-full bg-muted">{children}</div>
}

function BusyBar({ label }: Readonly<{ label: string }>) {
  return (
    <div role="progressbar" aria-label={label} className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-primary/20">
      <div className="h-full w-1/3 animate-indeterminate bg-primary motion-reduce:w-full motion-reduce:animate-pulse" />
    </div>
  )
}

const SMALL_BUTTON_CLASS = "h-control-sm px-2 text-meta"

const TILE_CLASS = "group/tile relative flex flex-col overflow-hidden rounded-card bg-card shadow-card"

const opener = "truncate text-meta font-semibold outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"

const focusOnMount = (element: HTMLElement | null) => element?.focus()

type Mode
  = | { kind: "viewing" }
    | { kind: "renaming", draft: string }
    | { kind: "confirming" }

export function AttachmentTile({ tile, edits = {}, onOpenFile }: Readonly<{
  tile: Tile
  edits?: TileEdits
  onOpenFile?: (tile: Tile) => void
}>) {
  const [mode, setMode] = useState<Mode>({ kind: "viewing" })
  const afterCloseRef = useRef<() => void>(undefined)
  const { onRename, onDelete, onMakeCover, onRemoveCover } = edits
  const pending = tile.pending === true
  const hasMenu = !pending && mode.kind === "viewing" && [
    onRename,
    onDelete,
    onMakeCover,
    onRemoveCover,
  ].some(edit => edit !== undefined)

  return (
    <li data-attachment={tile.kind} className={TILE_CLASS}>
      <Thumbnail>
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
      </Thumbnail>
      {pending && <BusyBar label={`Adding ${tile.name}`} />}
      {mode.kind === "confirming" && onDelete
        ? (
            <ConfirmDelete
              name={tile.name}
              onConfirm={() => {
                setMode({ kind: "viewing" })
                onDelete()
              }}
              onCancel={() => setMode({ kind: "viewing" })}
            />
          )
        : (
            <div className={cn("flex flex-col gap-1 p-2", hasMenu && "pe-10")}>
              {mode.kind === "renaming" && onRename
                ? (
                    <RenameInput
                      name={tile.name}
                      draft={mode.draft}
                      onDone={(name) => {
                        setMode({ kind: "viewing" })
                        if (name === undefined || name === tile.name)
                          return
                        void onRename(name).then((outcome) => {
                          if (outcome === "failed")
                            setMode({ kind: "renaming", draft: name })
                        })
                      }}
                    />
                  )
                : <TileName tile={tile} onOpenFile={onOpenFile} />}
              <span className="text-meta text-muted-foreground">
                {tile.kind === "link"
                  ? "Link"
                  : fileSize(tile.bytes)}
              </span>
            </div>
          )}
      {hasMenu && (
        <DropdownMenu
          onOpenChangeComplete={(open) => {
            const after = afterCloseRef.current
            afterCloseRef.current = undefined
            if (!open)
              after?.()
          }}
        >
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="absolute end-1 bottom-1 z-10" />}>
            <Icon icon={MoreHorizontalIcon} />
            <span className="sr-only">{`Actions for ${tile.name}`}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onMakeCover && <DropdownMenuItem onClick={onMakeCover}>Make cover</DropdownMenuItem>}
            {onRemoveCover && <DropdownMenuItem onClick={onRemoveCover}>Remove cover</DropdownMenuItem>}
            {onRename && (
              <DropdownMenuItem
                onClick={() => {
                  afterCloseRef.current = () => setMode({ kind: "renaming", draft: tile.name })
                }}
              >
                Rename
              </DropdownMenuItem>
            )}
            {onDelete && (
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => {
                  afterCloseRef.current = () => setMode({ kind: "confirming" })
                }}
              >
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}

function TileName({ tile, onOpenFile }: Readonly<{ tile: Tile, onOpenFile?: (tile: Tile) => void }>) {
  if (tile.pending)
    return <span className="truncate text-meta font-semibold">{tile.name}</span>
  if (tile.kind === "link")
    return <a href={tile.url} target="_blank" rel="noopener noreferrer" className={opener}>{tile.name}</a>
  return (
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
  )
}

function RenameInput({ name, draft, onDone }: Readonly<{
  name: string
  draft: string
  onDone: (name: string | undefined) => void
}>) {
  const [error, setError] = useState<string>()
  const errorId = useId()
  const cancelledRef = useRef(false)

  return (
    <div className="flex flex-col gap-1">
      <Input
        aria-label={`Rename ${name}`}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error === undefined
          ? undefined
          : errorId}
        ref={focusOnMount}
        defaultValue={draft}
        maxLength={ATTACHMENT_NAME_MAX_LENGTH}
        onFocus={event => event.currentTarget.select()}
        onBlur={(event) => {
          const parsed = attachmentNameSchema.safeParse(event.currentTarget.value)
          onDone(!cancelledRef.current && parsed.success
            ? parsed.data
            : undefined)
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault()
            const parsed = attachmentNameSchema.safeParse(event.currentTarget.value)
            if (parsed.success)
              event.currentTarget.blur()
            else
              setError(parsed.error.issues[0]?.message)
          }
          else if (event.key === "Escape") {
            event.preventDefault()
            cancelledRef.current = true
            event.currentTarget.blur()
          }
        }}
        className="h-control-sm"
      />
      {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

function ConfirmDelete({ name, onConfirm, onCancel }: Readonly<{
  name: string
  onConfirm: () => void
  onCancel: () => void
}>) {
  const cancelOnEscape = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault()
      onCancel()
    }
  }
  return (
    <div role="group" aria-label={`Delete ${name}`} className="flex flex-col gap-2 p-2">
      <p className="text-meta wrap-break-word">{`Delete ${name}? This can't be undone.`}</p>
      <div className="flex flex-wrap gap-1">
        <Button variant="destructive" size="inline" className={SMALL_BUTTON_CLASS} onClick={onConfirm} onKeyDown={cancelOnEscape}>Delete</Button>
        <Button ref={focusOnMount} variant="ghost" size="inline" className={SMALL_BUTTON_CLASS} onClick={onCancel} onKeyDown={cancelOnEscape}>Cancel</Button>
      </div>
    </div>
  )
}

export function UploadTile({ upload, uploads }: Readonly<{ upload: Upload, uploads: Pick<Uploads, "onRetry" | "onDismiss"> }>) {
  const { failure } = upload
  return (
    <li
      data-upload={failure === undefined
        ? "pending"
        : "failed"}
      className={TILE_CLASS}
    >
      <Thumbnail>
        <TypeIcon icon={iconForFile(upload.name)} />
      </Thumbnail>
      {failure === undefined && <BusyBar label={`Uploading ${upload.name}`} />}
      <div className="flex flex-col gap-1 p-2">
        <span className="truncate text-meta font-semibold">{upload.name}</span>
        {failure === undefined
          ? <span className="text-meta text-muted-foreground">Uploading…</span>
          : (
              <>
                <span role="alert" className="text-meta text-destructive">{failure.reason}</span>
                <div className="flex flex-wrap gap-1">
                  {failure.retryable && (
                    <Button variant="secondary" size="inline" className={SMALL_BUTTON_CLASS} onClick={() => uploads.onRetry(upload.id)}>
                      Retry
                      <span className="sr-only">{` ${upload.name}`}</span>
                    </Button>
                  )}
                  <Button variant="ghost" size="inline" className={SMALL_BUTTON_CLASS} onClick={() => uploads.onDismiss(upload.id)}>
                    Dismiss
                    <span className="sr-only">{` ${upload.name}`}</span>
                  </Button>
                </div>
              </>
            )}
      </div>
    </li>
  )
}
