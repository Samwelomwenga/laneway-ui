import type { AppAbility } from "@/lib/abilities"
import type { Role, WorkspaceMember as WireWorkspaceMember, WorkspaceRole } from "@/types/api/membership"
import type { WorkspaceMemberPages, WorkspaceMembers } from "@/types/people"
import { subject } from "@casl/ability"
import { fullName } from "@/lib/api/profile"

export function workspaceMemberSubject(userId: string) {
  return subject("WorkspaceMember", {
    user: { id: userId },
  })
}

export function showsLeaveInNav(ability: AppAbility, role: Role, viewerId: string): boolean {
  return role !== "Admin" && ability.can("delete", workspaceMemberSubject(viewerId))
}

export function toWorkspaceMembers({ pages }: WorkspaceMemberPages): WorkspaceMembers {
  return {
    members: pages.flatMap(page => page.data.map(({ user, role }) => ({
      id: user.id,
      fullName: fullName(user),
      username: user.username,
      pictureUrl: user.profilePictureUrl,
      role,
      ...(user.pendingDeletion && { pendingDeletion: true }),
    }))),
    totalCount: pages[0]?.pagination.totalCount ?? 0,
  }
}

function mapMembers(members: WorkspaceMemberPages, change: (data: WireWorkspaceMember[]) => WireWorkspaceMember[]): WorkspaceMemberPages {
  return {
    ...members,
    pages: members.pages.map(page => ({
      ...page,
      data: change(page.data),
    })),
  }
}

export function withWorkspaceRole(members: WorkspaceMemberPages, userId: string, role: WorkspaceRole): WorkspaceMemberPages {
  return mapMembers(members, data => data.map(member => member.user.id === userId
    ? { ...member, role }
    : member))
}

export function withoutWorkspaceMember(members: WorkspaceMemberPages, userId: string): WorkspaceMemberPages {
  return mapMembers(members, data => data.filter(member => member.user.id !== userId))
}
