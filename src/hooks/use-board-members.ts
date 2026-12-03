import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query"
import { listBoardMembers } from "@/lib/api/board-members"
import { toBoardMembers } from "@/lib/board/board-members"
import { boardMemberKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"

const boardMemberQueries = {
  listByBoard: (boardId: string) => infiniteQueryOptions({
    queryKey: boardMemberKeys.infinite({ boardId }),
    queryFn: async ({ pageParam, signal }) => listBoardMembers(boardId, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

export function useBoardMembers(boardId: string) {
  return useInfiniteQuery({
    ...boardMemberQueries.listByBoard(boardId),
    select: toBoardMembers,
  })
}
