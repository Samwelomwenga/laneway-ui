import type { ApiFieldError } from "@/types/api/errors"
import type { Anchor } from "@/types/api/placement"

export type CopyKeep = "labels" | "checklists" | "attachments"

/** A blank `title` falls back to the source card's. An absent `keep` keeps everything, so the UI always sends it. */
export type CopyCardRequest = Anchor & {
  listId: string
  title?: string
  keep: CopyKeep[]
}

/** With no placement, the copy lands at the end of the board. */
export type CopyListRequest = {
  boardId: string
  name?: string
  keep: CopyKeep[]
}

export type BoardCopyKeep = CopyKeep | "cards"

/** laneway-api refuses `checklists` or `attachments` in `keep` without `cards`. */
export type CopyBoardRequest = {
  workspaceId: string
  name?: string
  keep: BoardCopyKeep[]
}

export type CopyJobKind = "List" | "Board"

export type CopyJobStatus = "Queued" | "Running" | "Succeeded" | "Failed"

export type CopyJob = {
  id: string
  kind: CopyJobKind
  sourceId: string
  /** The board the source sits on. For a board copy, the source itself. */
  boardId: string
  /** A board for a list copy, a workspace for a board copy. */
  destinationId: string
  status: CopyJobStatus
  resultId: string | null
  errors: ApiFieldError[] | null
  createdAt: string
  createdBy: string
  startedAt: string | null
  finishedAt: string | null
}
