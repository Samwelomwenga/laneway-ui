import type { BoardSearch } from "@/lib/api/boards"
import { infiniteQueryOptions, skipToken, useInfiniteQuery } from "@tanstack/react-query"
import { listBoards } from "@/lib/api/boards"
import { toBoardPages } from "@/lib/board/board-pages"
import { boardKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"

type WorkspaceBoardFilters = BoardSearch & { workspaceId: string }

const boardQueries = {
  infinite: ({ workspaceId, ...search }: WorkspaceBoardFilters) => infiniteQueryOptions({
    queryKey: boardKeys.infinite({ workspaceId, ...search }),
    queryFn: async ({ pageParam, signal }) => listBoards(workspaceId, pageParam, search, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

/** `undefined` waits for a workspace id. */
export function useBoards(filters: WorkspaceBoardFilters | undefined) {
  const options = boardQueries.infinite(filters ?? { workspaceId: "" })
  return useInfiniteQuery({
    ...options,
    queryFn: filters === undefined
      ? skipToken
      : options.queryFn,
    select: toBoardPages,
  })
}
