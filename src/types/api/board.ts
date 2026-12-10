import type { Label } from "@/types/api/label"
import type { BoardList } from "@/types/api/list"

export type BoardVisibility = "Private" | "Workspace" | "Public"

export type ArchiveFilter = "Exclude" | "Only" | "Include"

export type Board = {
  id: string
  name: string
  description: string
  workspaceId: string
  visibility: BoardVisibility
  isArchived: boolean
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type NewBoard = {
  name: string
  visibility: BoardVisibility
}

export type BoardView = Board & {
  labels: Label[]
  lists: BoardList[]
}
