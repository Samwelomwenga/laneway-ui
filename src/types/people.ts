import type { InfiniteData } from "@tanstack/react-query"
import type { BoardRole } from "@/lib/members"
import type { WorkspaceMember as WireWorkspaceMember, WorkspaceRole } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"

export type WorkspaceMemberPages = InfiniteData<PagedResponse<WireWorkspaceMember>>

export type WorkspaceMember = {
  id: string
  fullName: string
  username: string
  pictureUrl: string | null
  role: WorkspaceRole
  pendingDeletion?: boolean
}

export type WorkspaceMembers = {
  members: WorkspaceMember[]
  totalCount: number
}

export type Invite = {
  id: string
  email: string
  roleName: string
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

type RoleItem<Role extends string> = { value: Role, label: string }

export type Adding<Role extends string = BoardRole> = {
  place: "board" | "workspace"
  roles: readonly RoleItem<Role>[]
  defaultRole: Role
  onAdd: (target: AddTarget, role: Role) => Promise<AddResult>
}

export type WorkspaceMemberWrite = Promise<
  | { status: "saved" }
  | { status: "refused", messages: string[] }
  | { status: "failed" }
>

export type WorkspaceMemberEdits = {
  onChangeRole?: (member: WorkspaceMember, role: WorkspaceRole) => WorkspaceMemberWrite
  onRemove?: (member: WorkspaceMember) => WorkspaceMemberWrite
  onLeave?: () => WorkspaceMemberWrite
}
