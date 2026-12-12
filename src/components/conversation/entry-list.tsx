import type { CommentEdits, ConversationEntry, RestoreText } from "@/types/conversation"
import { ActivityLine } from "@/components/conversation/activity-line"
import { CommentRow } from "@/components/conversation/comment-row"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

type EntryProps = Readonly<{
  entry: ConversationEntry
  timeZone: string
  now: Date
  commentEdits?: CommentEdits
}>

export function EntryItem({ entry, timeZone, now, commentEdits }: EntryProps) {
  if (entry.kind === "activity")
    return <ActivityLine activity={entry} timeZone={timeZone} now={now} />
  return (
    <CommentRow
      comment={entry}
      timeZone={timeZone}
      now={now}
      {...(commentEdits && entry.editable && {
        onEdit: (text: string, restore: RestoreText) => commentEdits.onEdit(entry.id, text, restore),
      })}
      {...(commentEdits && entry.deletable && {
        onDelete: () => commentEdits.onDelete(entry.id),
      })}
    />
  )
}

export function EntriesLoading() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  )
}

export function EntriesFailed({ what, retry }: Readonly<{ what: string, retry: () => void }>) {
  return (
    <p role="alert" className="text-meta text-destructive">
      {`Couldn't load ${what}.`}
      {" "}
      <Button variant="link" size="inline" onClick={retry}>Retry</Button>
    </p>
  )
}
