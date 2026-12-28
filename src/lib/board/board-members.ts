import type { BoardRole } from "@/lib/members"
import type { BoardMember as WireBoardMember, BoardRole as WireBoardRole } from "@/types/api/membership"
import type { BoardMember, MemberPages } from "@/types/board"
import { fullName } from "@/lib/api/profile"

const WIRE_ROLES: Record<BoardRole, WireBoardRole> = {
  admin: "Admin",
  normal: "Normal",
  observer: "Observer",
}

export function toWireRole(role: BoardRole): WireBoardRole {
  return WIRE_ROLES[role]
}

function fromWireRole(role: WireBoardRole): BoardRole {
  return role.toLowerCase() as BoardRole
}

export function toBoardMembers({ pages }: MemberPages): BoardMember[] {
  return pages.flatMap(page => page.data.map(({ user, role, isGuest }) => ({
    id: user.id,
    fullName: fullName(user),
    username: user.username,
    pictureUrl: user.profilePictureUrl,
    role: fromWireRole(role),
    ...(isGuest && { guest: true }),
    ...(user.pendingDeletion && { pendingDeletion: true }),
  })))
}

function mapMembers(members: MemberPages, change: (data: WireBoardMember[]) => WireBoardMember[]): MemberPages {
  return {
    ...members,
    pages: members.pages.map(page => ({
      ...page,
      data: change(page.data),
    })),
  }
}

export function withMemberRole(members: MemberPages, userId: string, role: WireBoardRole): MemberPages {
  return mapMembers(members, data => data.map(member => member.user.id === userId
    ? { ...member, role }
    : member))
}

export function withoutMember(members: MemberPages, userId: string): MemberPages {
  return mapMembers(members, data => data.filter(member => member.user.id !== userId))
}
