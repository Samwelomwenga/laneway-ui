import type { ConversationComment } from "@/types/conversation"
import { MemberAvatar } from "@/components/members/member-avatar"
import { formatEntryTime } from "@/lib/dates"

export function CommentRow({ comment, timeZone, now }: Readonly<{ comment: ConversationComment, timeZone: string, now: Date }>) {
  const { author, createdAt, text, edited } = comment
  return (
    <li data-entry-id={comment.id} className="flex gap-3">
      <MemberAvatar member={author} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-meta">
          <span className="font-semibold text-foreground">{author.fullName}</span>
          <span className="text-muted-foreground">
            {" · "}
            <time dateTime={createdAt}>{formatEntryTime(createdAt, timeZone, now)}</time>
            {edited && " (edited)"}
          </span>
        </p>
        <p className="rounded-card bg-card px-3 py-2 text-body wrap-break-word whitespace-pre-wrap shadow-card">{text}</p>
      </div>
    </li>
  )
}
