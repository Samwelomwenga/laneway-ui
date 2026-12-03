import type { QueryClient } from "@tanstack/react-query"
import type { BoardSearch } from "@/lib/api/boards"
import type { NewBoard } from "@/types/api/board"
import { infiniteQueryOptions, skipToken, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { createBoard, listBoards } from "@/lib/api/boards"
import { toBoardPages } from "@/lib/board/board-pages"
import { boardKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { boardHref } from "@/lib/routes"

type WorkspaceBoardFilters = BoardSearch & { workspaceId: string }

const boardQueries = {
  infinite: ({ workspaceId, ...search }: WorkspaceBoardFilters) => infiniteQueryOptions({
    queryKey: boardKeys.infinite({ workspaceId, ...search }),
    queryFn: async ({ pageParam, signal }) => listBoards(workspaceId, pageParam, search, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

async function invalidateWorkspaceBoards(queryClient: QueryClient, workspaceId: string): Promise<void> {
  await queryClient.invalidateQueries({
    queryKey: boardKeys.infinite({ workspaceId }),
  })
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

export function useCreateBoard(workspaceId: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: async (board: NewBoard) => createBoard(workspaceId, board),
    meta: {
      lostChange: (board: NewBoard) => `Create the board ${board.name}`,
    },
    onSuccess: (board) => {
      void invalidateWorkspaceBoards(queryClient, workspaceId)
      router.replace(boardHref(workspaceId, board.id))
    },
  })
}
