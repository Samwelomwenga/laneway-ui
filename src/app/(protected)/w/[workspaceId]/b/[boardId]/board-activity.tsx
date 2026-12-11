"use client"

import type { ConversationView } from "@/types/conversation"
import { useState } from "react"
import { ActivityFeed } from "@/components/conversation/activity-feed"
import { toConversationState, useBoardActivity } from "@/hooks/use-activity"
import { useTimeZone } from "@/hooks/use-profile"

const COPY = {
  comments: { list: "Board comments", empty: "No comments on this board yet." },
  all: { list: "Board activity", empty: "Nothing has happened on this board yet." },
}

export function BoardActivity({ boardId }: Readonly<{ boardId: string }>) {
  const [view, setView] = useState<ConversationView>("all")
  const activity = useBoardActivity(boardId, view)
  const timeZone = useTimeZone()
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-2 pb-6">
      <ActivityFeed
        state={toConversationState(activity)}
        copy={COPY}
        view={{ value: view, onChange: setView }}
        timeZone={timeZone}
        now={new Date(activity.dataUpdatedAt)}
      />
    </div>
  )
}
