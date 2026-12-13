import type { Anchor } from "@/types/api/placement"

export type CopyKeep = "labels" | "checklists" | "attachments"

/** A blank `title` falls back to the source card's. An absent `keep` keeps everything, so the UI always sends it. */
export type CopyCardRequest = Anchor & {
  listId: string
  title?: string
  keep: CopyKeep[]
}
