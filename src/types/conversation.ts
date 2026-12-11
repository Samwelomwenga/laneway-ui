import type { InfiniteData } from "@tanstack/react-query"
import type { ActivityEntry } from "@/types/api/activity"
import type { PagedResponse } from "@/types/api/paging"

export type ActivityPages = InfiniteData<PagedResponse<ActivityEntry>>

export type ConversationAuthor = {
  id: string
  fullName: string
  pictureUrl?: string
}

export type SentenceScope = "card" | "board" | "workspace"

type NameAsRecorded = { name: string }

export type SentencePart = string | NameAsRecorded

export type SentenceLine = SentencePart[]

export type Sentence = {
  actor: string
  lines: SentenceLine[]
}

type EntryBase = {
  id: string
  author: ConversationAuthor
  createdAt: string
}

export type ConversationComment = EntryBase & {
  kind: "comment"
  text: string
  edited: boolean
  pending: boolean
  editable: boolean
  deletable: boolean
  cardTitle?: string
}

export type ConversationActivity = EntryBase & {
  kind: "activity"
  lines: SentenceLine[]
}

export type ConversationEntry = ConversationComment | ConversationActivity

export type ConversationView = "comments" | "all"

/** `restore` puts the text back where the reader typed it, so they can try again. */
export type CommentWriteOutcome = "done" | "restore"

export type CommentEdits = {
  onEdit: (commentId: string, text: string) => Promise<CommentWriteOutcome>
  onDelete: (commentId: string) => void
}

/** What sits under the conversation: a composer, or laneway-api's reason the viewer can't comment. */
export type ComposerSlot
  = | { kind: "composer", onPost: (text: string) => Promise<CommentWriteOutcome> }
    | { kind: "refused", reason: string }
    | { kind: "none" }

export type ConversationState
  = | { status: "loading" }
    | { status: "failed", retry: () => void }
    | {
      status: "loaded"
      entries: ConversationEntry[]
      loadEarlier?: () => void
      loadingEarlier: boolean
    }
