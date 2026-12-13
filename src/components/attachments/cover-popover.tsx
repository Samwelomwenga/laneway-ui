import type { LabelColor } from "@/lib/label-colors"
import type { CardCover, CoverEdits } from "@/types/board"
import { Delete02Icon, PaintBoardIcon, Upload01Icon } from "@hugeicons/core-free-icons"
import { useRef, useState } from "react"
import { ApiImage } from "@/components/api-image"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { coverAcceptAttribute } from "@/lib/attachments"
import { LABEL_COLOR_KEYS, LABEL_COLOR_NAMES } from "@/lib/label-colors"
import { cn } from "@/lib/utils"

type CoverImage = { id: string, name: string }

const selectedOutline = "aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ring"

export function CoverPopover({ cover, images, edits, className, triggerRef }: Readonly<{
  cover: CardCover | undefined
  images: CoverImage[]
  edits: CoverEdits
  className?: string
  triggerRef: React.RefObject<HTMLButtonElement | null>
}>) {
  const [open, setOpen] = useState(false)

  function pick(next: CardCover | undefined) {
    setOpen(false)
    edits.onChange(next)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger ref={triggerRef} render={<Button variant="secondary" className={className} />}>
        <Icon icon={PaintBoardIcon} />
        {cover
          ? "Change cover"
          : "Add a cover"}
      </PopoverTrigger>
      <PopoverContent finalFocus={triggerRef} className="gap-4">
        <PopoverTitle>Cover</PopoverTitle>
        <section className="flex flex-col gap-2">
          <h4 className="text-meta text-muted-foreground">Colors</h4>
          <ColorSwatches
            value={cover?.kind === "color"
              ? cover.color
              : undefined}
            onPick={color => pick({ kind: "color", color })}
          />
        </section>
        <section className="flex flex-col gap-2">
          <h4 className="text-meta text-muted-foreground">Images on this card</h4>
          {images.length > 0
            ? (
                <ul className="grid grid-cols-3 gap-1.5" aria-label="Cover images">
                  {images.map(image => (
                    <li key={image.id}>
                      <button
                        type="button"
                        aria-label={image.name}
                        aria-pressed={cover?.kind === "image" && cover.attachmentId === image.id}
                        onClick={() => pick({ kind: "image", attachmentId: image.id })}
                        className={cn("relative block aspect-video w-full overflow-hidden rounded-chip bg-muted", selectedOutline)}
                      >
                        <ApiImage attachmentId={image.id} alt="" fill sizes="5rem" className="object-cover" />
                      </button>
                    </li>
                  ))}
                </ul>
              )
            : <p className="text-meta text-muted-foreground">Attach a PNG, JPEG, GIF, or WebP to use it as a cover.</p>}
          {edits.onUpload && (
            <UploadImage
              onUpload={(file) => {
                setOpen(false)
                edits.onUpload?.(file)
              }}
            />
          )}
        </section>
        {cover && (
          <Button variant="ghost" onClick={() => pick(undefined)}>
            <Icon icon={Delete02Icon} />
            Remove cover
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}

function UploadImage({ onUpload }: Readonly<{ onUpload: (file: File) => void }>) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={coverAcceptAttribute()}
        aria-label="Upload a cover image"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ""
          if (file)
            onUpload(file)
        }}
      />
      <Button variant="secondary" onClick={() => inputRef.current?.click()}>
        <Icon icon={Upload01Icon} />
        Upload an image
      </Button>
    </>
  )
}

function ColorSwatches({ value, onPick }: Readonly<{ value: LabelColor | undefined, onPick: (color: LabelColor) => void }>) {
  return (
    <ul className="grid grid-cols-5 gap-1.5" aria-label="Cover colors">
      {LABEL_COLOR_KEYS.map(color => (
        <li key={color}>
          <button
            type="button"
            data-color={color}
            aria-label={LABEL_COLOR_NAMES[color]}
            aria-pressed={value === color}
            onClick={() => onPick(color)}
            className={cn("h-8 w-full rounded-chip bg-label-strong shadow-[inset_0_0_0_1px_var(--label-ring)]", selectedOutline)}
          />
        </li>
      ))}
    </ul>
  )
}
