import type { InfiniteData } from "@tanstack/react-query"
import type { ActivityEntry } from "@/types/api/activity"
import type { PagedResponse } from "@/types/api/paging"

export type ActivityPages = InfiniteData<PagedResponse<ActivityEntry>>

export type ConversationAuthor = {
  id: string
  fullName: string
  pictureUrl?: string
}

export type ConversationComment = {
  id: string
  author: ConversationAuthor
  createdAt: string
  text: string
  edited: boolean
}

export type ConversationState
  = | { status: "loading" }
    | { status: "failed", retry: () => void }
    | {
      status: "loaded"
      comments: ConversationComment[]
      loadEarlier?: () => void
      loadingEarlier: boolean
    }
