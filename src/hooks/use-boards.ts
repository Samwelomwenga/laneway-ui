import type { QueryClient } from "@tanstack/react-query"
import type { BoardSearch } from "@/lib/api/boards"
import type { NewBoard } from "@/types/api/board"
import type { Profile } from "@/types/api/user"
import type { CachedBoardView } from "@/types/board"
import { infiniteQueryOptions, queryOptions, skipToken, useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { profileQueries } from "@/hooks/use-profile"
import { createBoard, getBoard, listBoards } from "@/lib/api/boards"
import { toBoardPages } from "@/lib/board/board-pages"
import { toBoardData } from "@/lib/board/board-view"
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
  detail: (boardId: string) => queryOptions({
    queryKey: boardKeys.detail(boardId),
    queryFn: async ({ signal }): Promise<CachedBoardView> => getBoard(boardId, signal),
  }),
}

const toTimeContext = ({ id, timeZone }: Profile) => ({ userId: id, timeZone })

export async function invalidateWorkspaceBoards(queryClient: QueryClient, workspaceId: string): Promise<void> {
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

export function useFirstBoardPages(workspaceIds: readonly string[]) {
  const queryClient = useQueryClient()
  return useQueries({
    queries: workspaceIds.map(workspaceId => ({
      queryKey: [
        ...boardKeys.infinite({ workspaceId }),
        "loaded",
      ] as const,
      queryFn: async () => toBoardPages(await queryClient.infiniteQuery(boardQueries.infinite({ workspaceId }))).boards,
    })),
    combine: results => results.map(result => result.data ?? []),
  })
}

export async function boardWorkspace(queryClient: QueryClient, boardId: string): Promise<string> {
  const view = await queryClient.query(boardQueries.detail(boardId))
  return view.workspaceId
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

/** `board` stays `undefined` until both the board and the profile load, since due dates read in the profile's time zone. */
export function useBoard(boardId: string) {
  const profile = useQuery({
    ...profileQueries.me(),
    select: toTimeContext,
  })
  const context = profile.data
  const board = useQuery({
    ...boardQueries.detail(boardId),
    select: (view: CachedBoardView) => context && toBoardData(view, {
      ...context,
      now: new Date(),
    }),
  })
  return {
    board: board.data,
    userId: context?.userId,
    error: board.error ?? profile.error,
    refetch: async () => Promise.all([
      profile.refetch(),
      board.refetch(),
    ]),
  }
}
