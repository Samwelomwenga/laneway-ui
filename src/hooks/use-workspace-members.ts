import { infiniteQueryOptions, skipToken, useInfiniteQuery } from "@tanstack/react-query"
import { listWorkspaceMembers } from "@/lib/api/workspace-members"
import { toWorkspaceMembers } from "@/lib/people/workspace-members"
import { workspaceMemberKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"

const workspaceMemberQueries = {
  list: (workspaceId: string) => infiniteQueryOptions({
    queryKey: workspaceMemberKeys.infinite({ workspaceId }),
    queryFn: async ({ pageParam, signal }) => listWorkspaceMembers(workspaceId, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

export function useWorkspaceMembers(workspaceId: string | undefined) {
  const options = workspaceMemberQueries.list(workspaceId ?? "")
  return useInfiniteQuery({
    ...options,
    queryFn: workspaceId === undefined
      ? skipToken
      : options.queryFn,
    select: toWorkspaceMembers,
  })
}
