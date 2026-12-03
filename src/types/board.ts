import type { BoardVisibility } from "@/types/api/board"

export type BoardSummary = {
  id: string
  name: string
  visibility: BoardVisibility
  isArchived: boolean
}
