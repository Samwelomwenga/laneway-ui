"use client"

import type { CommentEdits, ConversationComment } from "@/types/conversation"
import { useState } from "react"
import { MemberAvatar } from "@/components/members/member-avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { COMMENT_MAX_LENGTH } from "@/lib/board-schemas"
import { formatEntryTime } from "@/lib/dates"
import { cn } from "@/lib/utils"

type RowProps = Readonly<{
  comment: ConversationComment
  timeZone: string
  now: Date
  edits?: CommentEdits
}>

type Mode = { kind: "reading" } | { kind: "editing", draft: string } | { kind: "confirming" }

function focusOnMount(field: HTMLTextAreaElement | null) {
  field?.focus()
}

function revealOnMount(node: HTMLElement | null) {
  node?.scrollIntoView({ block: "nearest" })
}

export function CommentRow({ comment, timeZone, now, edits }: RowProps) {
  const { id, author, createdAt, text, edited, pending } = comment
  const [mode, setMode] = useState<Mode>({ kind: "reading" })
  const canEdit = edits !== undefined && comment.editable
  const canDelete = edits !== undefined && comment.deletable

  async function save(draft: string) {
    const trimmed = draft.trim()
    setMode({ kind: "reading" })
    if (trimmed === text || !edits)
      return
    if (await edits.onEdit(id, trimmed) === "restore")
      setMode({ kind: "editing", draft: trimmed })
  }

  return (
    <li data-entry-id={id} className="flex gap-3">
      <MemberAvatar member={author} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {comment.cardTitle !== undefined && (
          <p className="text-meta text-muted-foreground">
            {"On "}
            <span className="font-medium text-foreground">{comment.cardTitle}</span>
          </p>
        )}
        <p className="text-meta">
          <span className="font-semibold text-foreground">{author.fullName}</span>
          <span className="text-muted-foreground">
            {" · "}
            <time dateTime={createdAt}>{formatEntryTime(createdAt, timeZone, now)}</time>
            {edited && " (edited)"}
          </span>
        </p>
        {mode.kind === "editing"
          ? (
              <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  void save(mode.draft)
                }}
              >
                <Textarea
                  ref={focusOnMount}
                  aria-label="Edit comment"
                  value={mode.draft}
                  maxLength={COMMENT_MAX_LENGTH}
                  onChange={event => setMode({ kind: "editing", draft: event.target.value })}
                />
                <div className="flex gap-2">
                  <Button type="submit" disabled={mode.draft.trim() === ""}>Save</Button>
                  <Button type="button" variant="ghost" onClick={() => setMode({ kind: "reading" })}>Cancel</Button>
                </div>
              </form>
            )
          : (
              <p className={cn("rounded-card bg-card px-3 py-2 text-body wrap-break-word whitespace-pre-wrap shadow-card", pending && "opacity-60")}>{text}</p>
            )}
        {mode.kind === "confirming" && (
          <div ref={revealOnMount} role="group" aria-label="Delete this comment?" className="flex flex-wrap items-center gap-2 rounded-control bg-destructive/10 px-3 py-2">
            <span className="text-meta">Delete this comment?</span>
            <Button variant="destructive" onClick={() => edits?.onDelete(id)}>Delete</Button>
            <Button variant="ghost" onClick={() => setMode({ kind: "reading" })}>Cancel</Button>
          </div>
        )}
        {mode.kind === "reading" && (canEdit || canDelete) && (
          <div className="flex gap-3">
            {canEdit && <Button variant="link" size="inline" className="text-meta text-muted-foreground" onClick={() => setMode({ kind: "editing", draft: text })}>Edit</Button>}
            {canDelete && <Button variant="link" size="inline" className="text-meta text-muted-foreground" onClick={() => setMode({ kind: "confirming" })}>Delete</Button>}
          </div>
        )}
      </div>
    </li>
  )
}
