import type { QueryClient } from "@tanstack/react-query"
import type { BoardSearch } from "@/lib/api/boards"
import type { Board, BoardChange, NewBoard } from "@/types/api/board"
import type { Profile } from "@/types/api/user"
import type { BoardSnapshot, CachedBoardView } from "@/types/board"
import { infiniteQueryOptions, queryOptions, skipToken, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toastManager } from "@/components/ui/toast"
import { profileQueries } from "@/hooks/use-profile"
import { createBoard, getBoard, listBoards, updateBoard } from "@/lib/api/boards"
import { ApiError } from "@/lib/api/errors"
import { toBoardPages } from "@/lib/board/board-pages"
import { toBoardData } from "@/lib/board/board-view"
import { patchBoard, readBoard, restoreBoard, updateBoard as setBoardView, toastWriteFailure } from "@/lib/board/board-writes"
import { boardKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { runScoped } from "@/lib/queries/scoped-mutation"
import { boardHref, workspaceHref } from "@/lib/routes"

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

/** A 404 on a board write means the board is gone or the caller lost access, so they go to the workspace. */
export function useBoardGone() {
  const router = useRouter()
  return (error: Error, workspaceId: string | undefined): boolean => {
    if (!(error instanceof ApiError) || error.status !== 404)
      return false
    toastManager.add({
      title: "This board is gone or you lost access.",
      type: "error",
    })
    if (workspaceId !== undefined)
      router.replace(workspaceHref(workspaceId))
    return true
  }
}

type BoardEdit = { name: string } | { description: string }

export function useUpdateBoard(boardId: string) {
  const queryClient = useQueryClient()
  const gone = useBoardGone()
  return (edit: BoardEdit) => {
    const workspaceId = readBoard(queryClient, boardId)?.workspaceId
    runScoped<Board, BoardEdit, BoardSnapshot>(queryClient, `board:${boardId}`, {
      mutationFn: async (variables) => {
        const view = readBoard(queryClient, boardId)
        const change: BoardChange = {
          name: view?.name ?? "",
          description: view?.description ?? "",
          ...variables,
        }
        return updateBoard(boardId, change)
      },
      meta: {
        lostChange: (variables: BoardEdit) => "name" in variables
          ? `Rename the board to ${variables.name}`
          : "Change the board's description",
      },
      onMutate: async variables => patchBoard(queryClient, boardId, view => ({
        ...view,
        ...variables,
      })),
      onSuccess: (board) => {
        setBoardView(queryClient, boardId, view => ({
          ...view,
          name: board.name,
          description: board.description,
        }))
        void invalidateWorkspaceBoards(queryClient, board.workspaceId)
      },
      onError: (error, variables, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        if (gone(error, workspaceId))
          return
        toastWriteFailure(error, "name" in variables
          ? "Couldn't rename the board."
          : "Couldn't save the description.", [400, 403, 409])
      },
    }, edit)
  }
}
