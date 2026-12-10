import type { WorkspaceRole } from "@/types/api/membership"

export type WorkspaceMember = {
  id: string
  fullName: string
  username: string
  role: WorkspaceRole
}

export type WorkspaceMembers = {
  members: WorkspaceMember[]
  totalCount: number
}
