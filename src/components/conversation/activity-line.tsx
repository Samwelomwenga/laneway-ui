import type { ConversationActivity, SentenceLine } from "@/types/conversation"
import { MemberAvatar } from "@/components/members/member-avatar"
import { formatEntryTime } from "@/lib/dates"

function lineText(parts: SentenceLine) {
  return parts.map(part => typeof part === "string"
    ? part
    : part.name).join("")
}

function Parts({ parts }: Readonly<{ parts: SentenceLine }>) {
  const [first, ...rest] = parts
  if (first === undefined)
    return null
  return (
    <>
      {typeof first === "string"
        ? first
        : <span className="text-foreground">{first.name}</span>}
      <Parts parts={rest} />
    </>
  )
}

export function ActivityLine({ activity, timeZone, now }: Readonly<{ activity: ConversationActivity, timeZone: string, now: Date }>) {
  const { author, createdAt, lines } = activity
  return (
    <li data-entry-id={activity.id} className="flex gap-3 text-meta text-muted-foreground">
      <span className="flex w-8 shrink-0 justify-center">
        <MemberAvatar member={author} className="size-6" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
        {lines.map(parts => (
          <p key={lineText(parts)}>
            <span className="font-medium text-foreground">{author.fullName}</span>
            {" "}
            <Parts parts={parts} />
          </p>
        ))}
        <time dateTime={createdAt}>{formatEntryTime(createdAt, timeZone, now)}</time>
      </div>
    </li>
  )
}
