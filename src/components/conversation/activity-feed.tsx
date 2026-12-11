"use client"

import type { ConversationState, ConversationView, FeedCopy } from "@/types/conversation"
import { EntriesFailed, EntriesLoading, EntryItem } from "@/components/conversation/entry-list"
import { isView, VIEWS, ViewTabsList } from "@/components/conversation/view-tabs"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent } from "@/components/ui/tabs"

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
  if (state.status === "loading")
    return <EntriesLoading />
  if (state.status === "failed")
    return <EntriesFailed what="the activity" retry={state.retry} />
  if (state.entries.length === 0)
    return <p className="text-meta text-muted-foreground">{copy.empty}</p>
  return (
    <div className="flex flex-col gap-4">
      <ol aria-label={copy.list} className="flex flex-col gap-4">
        {state.entries.map(entry => <EntryItem key={entry.id} entry={entry} timeZone={timeZone} now={now} />)}
      </ol>
      {state.loadEarlier && (
        <Button variant="secondary" className="self-start" disabled={state.loadingEarlier} onClick={state.loadEarlier}>
          Load more
        </Button>
      )}
    </div>
  )
}
