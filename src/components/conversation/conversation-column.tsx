"use client"

import type { CommentEdits, ComposerSlot, ConversationState, ConversationView } from "@/types/conversation"
import { Comment01Icon } from "@hugeicons/core-free-icons"
import { useId } from "react"
import { ActivityLine } from "@/components/conversation/activity-line"
import { CommentRow } from "@/components/conversation/comment-row"
import { Composer } from "@/components/conversation/composer"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useConversationScroll } from "@/hooks/use-conversation-scroll"

type BodyProps = Readonly<{
  state: ConversationState
  view: ConversationView
  timeZone: string
  now: Date
  commentEdits?: CommentEdits
}>

type ColumnProps = BodyProps & Readonly<{
  onViewChange: (view: ConversationView) => void
  composer: ComposerSlot
}>

const VIEW_COPY: Record<ConversationView, { tab: string, list: string, empty: string }> = {
  comments: { tab: "Comments", list: "Comments", empty: "No comments yet." },
  all: { tab: "All", list: "Comments and activity", empty: "Nothing has happened on this card yet." },
}

const VIEWS: readonly ConversationView[] = ["comments", "all"]

function isView(value: unknown): value is ConversationView {
  return typeof value === "string" && Object.hasOwn(VIEW_COPY, value)
}

export function ConversationColumn({ state, view, onViewChange, composer, commentEdits, timeZone, now }: ColumnProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex min-h-0 min-w-0 flex-col border-t p-4 sm:p-7 md:border-s md:border-t-0 md:bg-muted/40 md:p-5 md:pt-14">
      <Tabs
        value={view}
        onValueChange={(value) => {
          if (isView(value))
            onViewChange(value)
        }}
        className="min-h-0 flex-1 gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={headingId} className="flex items-center gap-2 text-heading">
            <Icon icon={Comment01Icon} />
            Conversation
          </h3>
          <TabsList aria-label="Show">
            {VIEWS.map(option => <TabsTrigger key={option} value={option}>{VIEW_COPY[option].tab}</TabsTrigger>)}
          </TabsList>
        </div>
        {VIEWS.map(option => (
          <TabsContent key={option} value={option} className="flex min-h-0 flex-col">
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex min-h-full flex-col justify-end gap-3 pe-3 [overflow-anchor:none]">
                <ConversationBody state={state} view={option} timeZone={timeZone} now={now} {...(commentEdits && { commentEdits })} />
              </div>
            </ScrollArea>
          </TabsContent>
        ))}
      </Tabs>
      <ComposerArea composer={composer} />
    </section>
  )
}

function ComposerArea({ composer }: Readonly<{ composer: ComposerSlot }>) {
  if (composer.kind === "none")
    return null
  return (
    <div className="sticky bottom-0 -mx-4 bg-popover px-4 pt-3 pb-4 sm:-mx-7 sm:px-7 md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
      {composer.kind === "composer"
        ? <Composer onPost={composer.onPost} />
        : <p className="rounded-control bg-muted px-3 py-2 text-meta text-muted-foreground">{composer.reason}</p>}
    </div>
  )
}

function ConversationBody({ state, view, timeZone, now, commentEdits }: BodyProps) {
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
  if (state.entries.length === 0) {
    return (
      <p className="text-meta text-muted-foreground">{VIEW_COPY[view].empty}</p>
    )
  }
  return <EntryList {...state} view={view} timeZone={timeZone} now={now} {...(commentEdits && { commentEdits })} />
}

type ListProps = Readonly<Omit<Extract<ConversationState, { status: "loaded" }>, "status"> & {
  view: ConversationView
  timeZone: string
  now: Date
  commentEdits?: CommentEdits
}>

function EntryList({ entries, loadEarlier, loadingEarlier, view, timeZone, now, commentEdits }: ListProps) {
  const listRef = useConversationScroll(entries[0]?.id, entries.at(-1)?.id)
  return (
    <>
      {loadEarlier && (
        <Button variant="secondary" className="self-center" disabled={loadingEarlier} onClick={loadEarlier}>
          Show earlier
        </Button>
      )}
      <ol
        ref={listRef}
        aria-label={VIEW_COPY[view].list}
        className="flex flex-col gap-4"
      >
        {entries.map(entry => entry.kind === "comment"
          ? <CommentRow key={entry.id} comment={entry} timeZone={timeZone} now={now} {...(commentEdits && { edits: commentEdits })} />
          : <ActivityLine key={entry.id} activity={entry} timeZone={timeZone} now={now} />)}
      </ol>
    </>
  )
}
