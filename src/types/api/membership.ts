import type { MongoQuery } from "@casl/ability"

export type BoardRole = "Admin" | "Normal" | "Observer"

export type WorkspaceRole = "Admin" | "Normal"

/** A board role, or `None` for someone who reads the board without being on it. */
export type Role = BoardRole | "None"

type MemberStatus = "Active" | "Invited"

type MemberUser = {
  id: string
  username: string
  firstName: string
  lastName: string
  profilePictureUrl: string | null
  pendingDeletion: boolean
}

export type BoardMember = {
  user: MemberUser
  role: BoardRole
  status: MemberStatus
  isGuest: boolean
}

export type WorkspaceMember = {
  user: MemberUser
  role: WorkspaceRole
  status: MemberStatus
}

export type AddMemberRequest<Role extends string> = { role: Role } & (
  | { username: string }
  | { email: string }
  | { userId: string }
)

export type AddedBoardMember
  = | { status: "Active", user: MemberUser, role: BoardRole, isGuest: boolean, email: null, inviteId: null }
    | { status: "Invited", user: null, role: BoardRole, isGuest: null, email: string, inviteId: string }

export type AddedWorkspaceMember
  = | { status: "Active", user: MemberUser, role: WorkspaceRole, email: null, inviteId: null }
    | { status: "Invited", user: null, role: WorkspaceRole, email: string, inviteId: string }

type Invite<Role extends string> = {
  id: string
  email: string
  role: Role
  invitedBy: MemberUser | null
  createdAt: string
  expiresAt: string
}

export type BoardInvite = Invite<BoardRole>

export type WorkspaceInvite = Invite<WorkspaceRole>

export type AbilityAction = "create" | "read" | "update" | "delete" | "move" | "archive" | "join"

export type AbilitySubject
  = | "Board"
    | "List"
    | "Card"
    | "Label"
    | "Checklist"
    | "Attachment"
    | "Comment"
    | "Activity"
    | "BoardMember"
    | "Invite"
    | "Workspace"
    | "WorkspaceMember"
    | "BoardSettings"

export type AbilityRule = {
  action: AbilityAction[]
  subject: AbilitySubject[]
  conditions?: MongoQuery
  inverted?: true
  reason?: string
}

export type Abilities = {
  role: Role
  rules: AbilityRule[]
}
