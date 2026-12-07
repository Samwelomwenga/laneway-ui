import type { Label } from "@/types/api/label"
import type { BoardList } from "@/types/api/list"
import type { Role } from "@/types/api/membership"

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

type BoardCommenting = "Disabled" | "Members" | "Observers" | "Workspace" | "Public"

type BoardAddingMembers = "Admins" | "Members"

type BoardViewer = {
  role: Role
  isMember: boolean
  commenting: BoardCommenting
  addingMembers: BoardAddingMembers
}

export type BoardView = Board & {
  labels: Label[]
  lists: BoardList[]
  viewer: BoardViewer
}
