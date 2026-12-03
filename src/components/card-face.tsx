import type { CardCover, CardFaceData } from "@/types/board"
import {
  Attachment01Icon,
  Calendar03Icon,
  CheckListIcon,
  Comment01Icon,
  MoreHorizontalIcon,
  TextAlignLeftIcon,
} from "@hugeicons/core-free-icons"
import { format } from "date-fns"
import Image from "next/image"
import { Icon } from "@/components/icon"
import { LabelChip } from "@/components/label-chip"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardTitle } from "@/components/ui/card"
import { fromCalendarDay } from "@/lib/card-fields"
import { cn } from "@/lib/utils"

export function CardFace({
  card,
  onOpen,
  grip,
  menu,
}: Readonly<{
  card: CardFaceData
  onOpen?: () => void
  grip?: React.ReactNode
  menu?: React.ReactNode
}>) {
  const { title, cover, labels = [] } = card
  return (
    <Card>
      {cover && <CoverStrip cover={cover} />}
      <CardContent className={cn(cover && "pt-card-inner", cover?.kind !== "image" && "*:first:pe-control-sm")}>
        {labels.length > 0 && (
          <ul aria-label="Labels" className="relative z-1 flex flex-wrap items-center gap-1.5">
            {labels.map(label => (
              <li key={label.id} className="flex max-w-full">
                <LabelChip label={label} />
              </li>
            ))}
          </ul>
        )}
        <CardTitle>
          {onOpen
            ? (
                <button
                  type="button"
                  data-card-open=""
                  onClick={onOpen}
                  className="text-start outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                >
                  {title}
                </button>
              )
            : title}
        </CardTitle>
        <CardMeta card={card} />
      </CardContent>
      {grip}
      {menu ?? <CardMenuButton title={title} hasCover={cover !== undefined} />}
    </Card>
  )
}

export function CardMenuButton({
  title,
  hasCover,
  className,
  ...props
}: Readonly<React.ComponentProps<typeof Button> & { title: string, hasCover: boolean }>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      data-card-menu=""
      className={cn(
        "absolute end-1.5 top-1.5 z-2 pointer-coarse:end-0 pointer-coarse:top-0 pointer-fine:opacity-0 pointer-fine:group-focus-within/card:opacity-100 pointer-fine:group-hover/card:opacity-100 pointer-fine:aria-expanded:opacity-100",
        hasCover && "bg-card shadow-card",
        className,
      )}
      {...props}
    >
      <Icon icon={MoreHorizontalIcon} />
      <span className="sr-only">{`Actions for ${title}`}</span>
    </Button>
  )
}

function CoverStrip({ cover }: Readonly<{ cover: CardCover }>) {
  if (cover.kind === "color") {
    return (
      <div
        data-color={cover.color}
        className="h-7 bg-label-strong shadow-[inset_0_-1px_0_var(--label-ring)]"
      />
    )
  }
  return (
    <div className="relative aspect-video">
      <Image src={cover.src} alt="" fill sizes="18rem" className="object-cover object-center" />
    </div>
  )
}

function CardMeta({ card }: Readonly<{ card: CardFaceData }>) {
  const { due, checkItemCount = 0, checkedItemCount = 0, hasDescription = false, comments = 0, attachments = 0 } = card
  if (!due && checkItemCount === 0 && !hasDescription && comments === 0 && attachments === 0)
    return null

  return (
    <CardFooter>
      {due && <DueDate due={due} />}
      {checkItemCount > 0 && (
        <MetaItem
          icon={CheckListIcon}
          className={cn(checkedItemCount === checkItemCount && "text-success")}
          label={`Checklist, ${checkedItemCount} of ${checkItemCount} checked`}
          visible={`${checkedItemCount}/${checkItemCount}`}
        />
      )}
      {hasDescription && <MetaItem icon={TextAlignLeftIcon} label="Has a description" />}
      {comments > 0 && <MetaItem icon={Comment01Icon} label={plural(comments, "comment")} visible={String(comments)} />}
      {attachments > 0 && <MetaItem icon={Attachment01Icon} label={plural(attachments, "attachment")} visible={String(attachments)} />}
    </CardFooter>
  )
}

function DueDate({ due }: Readonly<{ due: NonNullable<CardFaceData["due"]> }>) {
  const date = format(fromCalendarDay(due.date), "MMM d")
  if (due.complete === true)
    return <MetaItem icon={Calendar03Icon} className="text-success" label={`Due ${date}, complete`} visible={date} />
  if (due.overdue === true)
    return <MetaItem icon={Calendar03Icon} className="text-destructive" label={`Due ${date}, overdue`} visible={`${date}, overdue`} />
  return <MetaItem icon={Calendar03Icon} label={`Due ${date}`} visible={date} />
}

function plural(count: number, noun: string) {
  const suffix = count === 1
    ? ""
    : "s"
  return `${count} ${noun}${suffix}`
}

function MetaItem({
  icon,
  className,
  label,
  visible,
}: Readonly<{
  icon: React.ComponentProps<typeof Icon>["icon"]
  className?: string
  label: string
  visible?: string
}>) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <Icon icon={icon} size="meta" />
      <span className="sr-only">{label}</span>
      {visible !== undefined && <span aria-hidden>{visible}</span>}
    </span>
  )
}
