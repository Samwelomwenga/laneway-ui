import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query"
import { listWorkspaces } from "@/lib/api/workspaces"
import { workspaceKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { toWorkspaceItems } from "@/lib/workspace-pages"

const workspaceQueries = {
  infinite: () => infiniteQueryOptions({
    queryKey: workspaceKeys.infinite(),
    queryFn: async ({ pageParam, signal }) => listWorkspaces(pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

export function useWorkspaces() {
  return useInfiniteQuery({
    ...workspaceQueries.infinite(),
    select: toWorkspaceItems,
  })
}
