import type { InfiniteData } from "@tanstack/react-query"
import type { BoardRole } from "@/lib/members"
import type { BoardMember as WireBoardMember } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import type { BoardMember } from "@/types/board"
import { fullName } from "@/lib/api/profile"

export function toBoardMembers({ pages }: InfiniteData<PagedResponse<WireBoardMember>>): BoardMember[] {
  return pages.flatMap(page => page.data.map(({ user, role, isGuest }) => ({
    id: user.id,
    fullName: fullName(user),
    username: user.username,
    role: role.toLowerCase() as BoardRole,
    ...(isGuest && { guest: true }),
  })))
}
