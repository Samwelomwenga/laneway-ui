import type { BoardRole } from "@/lib/members"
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

export type BoardInvite = {
  id: string
  email: string
  role: BoardRole
  invitedBy: string | undefined
  expiresAt: string
}

export type AddTarget = { username: string } | { email: string }

export type AddResult
  = | { status: "joined", fullName: string, guest: boolean }
    | { status: "invited", email: string }
    | { status: "invalid", message: string }
    | { status: "refused", message: string }
    | { status: "failed" }

export type Adding = {
  roles: readonly BoardRole[]
  onAdd: (target: AddTarget, role: BoardRole) => Promise<AddResult>
}
