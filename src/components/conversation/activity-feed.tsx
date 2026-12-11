"use client"

import type { ConversationState, ConversationView } from "@/types/conversation"
import { ActivityLine } from "@/components/conversation/activity-line"
import { CommentRow } from "@/components/conversation/comment-row"
import { isView, VIEWS, ViewTabsList } from "@/components/conversation/view-tabs"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent } from "@/components/ui/tabs"

type FeedCopy = Readonly<{ list: string, empty: string }>

type BodyProps = Readonly<{
  state: ConversationState
  copy: FeedCopy
  timeZone: string
  now: Date
}>

type FeedProps = Readonly<Omit<BodyProps, "copy"> & {
  copy: FeedCopy | Record<ConversationView, FeedCopy>
  view?: { value: ConversationView, onChange: (view: ConversationView) => void }
}>

function copyFor(copy: FeedProps["copy"], view: ConversationView): FeedCopy {
  return "list" in copy
    ? copy
    : copy[view]
}

export function ActivityFeed({ state, copy, view, timeZone, now }: FeedProps) {
  if (!view)
    return <FeedBody state={state} copy={copyFor(copy, "all")} timeZone={timeZone} now={now} />
  return (
    <Tabs
      value={view.value}
      onValueChange={(value) => {
        if (isView(value))
          view.onChange(value)
      }}
      className="gap-4"
    >
      <ViewTabsList />
      {VIEWS.map(option => (
        <TabsContent key={option} value={option}>
          <FeedBody state={state} copy={copyFor(copy, option)} timeZone={timeZone} now={now} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function FeedBody({ state, copy, timeZone, now }: BodyProps) {
  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-hidden>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    )
  }
  if (state.status === "failed") {
    return (
      <p role="alert" className="text-meta text-destructive">
        Couldn't load the activity.
        {" "}
        <Button variant="link" size="inline" onClick={state.retry}>Retry</Button>
      </p>
    )
  }
  if (state.entries.length === 0)
    return <p className="text-meta text-muted-foreground">{copy.empty}</p>
  return (
    <div className="flex flex-col gap-4">
      <ol aria-label={copy.list} className="flex flex-col gap-4">
        {state.entries.map(entry => entry.kind === "comment"
          ? <CommentRow key={entry.id} comment={entry} timeZone={timeZone} now={now} />
          : <ActivityLine key={entry.id} activity={entry} timeZone={timeZone} now={now} />)}
      </ol>
      {state.loadEarlier && (
        <Button variant="secondary" className="self-start" disabled={state.loadingEarlier} onClick={state.loadEarlier}>
          Load more
        </Button>
      )}
    </div>
  )
}
