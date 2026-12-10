import type { InfiniteData } from "@tanstack/react-query"
import type { WorkspaceMember as WireWorkspaceMember } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import type { WorkspaceMembers } from "@/types/people"
import { fullName } from "@/lib/api/profile"

export function toWorkspaceMembers({ pages }: InfiniteData<PagedResponse<WireWorkspaceMember>>): WorkspaceMembers {
  return {
    members: pages.flatMap(page => page.data.map(({ user, role }) => ({
      id: user.id,
      fullName: fullName(user),
      username: user.username,
      role,
    }))),
    totalCount: pages[0]?.pagination.totalCount ?? 0,
  }
}
