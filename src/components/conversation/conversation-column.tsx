"use client"

import type { ConversationState } from "@/types/conversation"
import { Comment01Icon } from "@hugeicons/core-free-icons"
import { useId } from "react"
import { CommentRow } from "@/components/conversation/comment-row"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { useConversationScroll } from "@/hooks/use-conversation-scroll"

type ColumnProps = Readonly<{
  state: ConversationState
  timeZone: string
  now: Date
}>

export function ConversationColumn({ state, timeZone, now }: ColumnProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex min-h-0 min-w-0 flex-col gap-3 border-t p-4 sm:p-7 md:border-s md:border-t-0 md:bg-muted/40 md:p-5 md:pt-14">
      <h3 id={headingId} className="flex items-center gap-2 text-heading">
        <Icon icon={Comment01Icon} />
        Conversation
      </h3>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-h-full flex-col justify-end gap-3 pe-3 [overflow-anchor:none]">
          <ConversationBody state={state} timeZone={timeZone} now={now} />
        </div>
      </ScrollArea>
    </section>
  )
}

function ConversationBody({ state, timeZone, now }: ColumnProps) {
  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-hidden>
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    )
  }
  if (state.status === "failed") {
    return (
      <p role="alert" className="text-meta text-destructive">
        Couldn't load the conversation.
        {" "}
        <Button variant="link" size="inline" onClick={state.retry}>Retry</Button>
      </p>
    )
  }
  if (state.comments.length === 0)
    return <p className="text-meta text-muted-foreground">No comments yet.</p>
  return <CommentList {...state} timeZone={timeZone} now={now} />
}

type ListProps = Readonly<Omit<Extract<ConversationState, { status: "loaded" }>, "status"> & {
  timeZone: string
  now: Date
}>

function CommentList({ comments, loadEarlier, loadingEarlier, timeZone, now }: ListProps) {
  const listRef = useConversationScroll(comments[0]?.id, comments.at(-1)?.id)
  return (
    <>
      {loadEarlier && (
        <Button variant="secondary" className="self-center" disabled={loadingEarlier} onClick={loadEarlier}>
          Show earlier
        </Button>
      )}
      <ol ref={listRef} aria-label="Comments" className="flex flex-col gap-4">
        {comments.map(comment => <CommentRow key={comment.id} comment={comment} timeZone={timeZone} now={now} />)}
      </ol>
    </>
  )
}
