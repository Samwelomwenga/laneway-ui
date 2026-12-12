import type { QueryClient } from "@tanstack/react-query"
import type { BoardSearch } from "@/lib/api/boards"
import type { Board, BoardChange, NewBoard } from "@/types/api/board"
import type { Profile } from "@/types/api/user"
import type { BoardSnapshot, CachedBoardView } from "@/types/board"
import { infiniteQueryOptions, queryOptions, skipToken, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toastManager } from "@/components/ui/toast"
import { invalidateBoardAbilities, invalidateWorkspaceAbilities, refetchFindsBoardGone } from "@/hooks/use-abilities"
import { profileQueries } from "@/hooks/use-profile"
import { createBoard, deleteBoard, getBoard, listBoards, moveBoard, setBoardArchived, updateBoard } from "@/lib/api/boards"
import { ApiError } from "@/lib/api/errors"
import { toBoardPages } from "@/lib/board/board-pages"
import { toBoardData } from "@/lib/board/board-view"
import { isBoardGone, patchBoard, readBoard, restoreBoard, updateBoard as setBoardView, toastWriteFailure } from "@/lib/board/board-writes"
import { boardKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { removeWhenUnused } from "@/lib/queries/remove-when-unused"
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
    if (!isBoardGone(error))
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

function useBoardLifecycleFailure(boardId: string) {
  const queryClient = useQueryClient()
  const gone = useBoardGone()
  return (error: Error, fallback: string) => {
    if (!gone(error, readBoard(queryClient, boardId)?.workspaceId))
      toastWriteFailure(error, fallback)
  }
}

export function useSetBoardArchived(boardId: string) {
  const queryClient = useQueryClient()
  const fail = useBoardLifecycleFailure(boardId)
  return useMutation({
    mutationFn: async (archived: boolean) => setBoardArchived(boardId, archived),
    meta: {
      lostChange: (archived: boolean) => archived
        ? "Archive the board"
        : "Restore the board",
    },
    onSuccess: () => {
      const workspaceId = readBoard(queryClient, boardId)?.workspaceId
      void queryClient.invalidateQueries({
        queryKey: boardKeys.detail(boardId),
      })
      invalidateBoardAbilities(queryClient, boardId)
      if (workspaceId !== undefined)
        void invalidateWorkspaceBoards(queryClient, workspaceId)
    },
    onError: (error, archived) => fail(error, archived
      ? "Couldn't archive the board."
      : "Couldn't restore the board."),
  })
}

export function useDeleteBoard(boardId: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const fail = useBoardLifecycleFailure(boardId)
  return useMutation({
    mutationFn: async (_board: { workspaceId: string, name: string }) => deleteBoard(boardId),
    meta: {
      lostChange: ({ name }: { name: string }) => `Delete ${name}`,
    },
    onSuccess: (_reply, { workspaceId, name }) => {
      router.replace(workspaceHref(workspaceId))
      removeWhenUnused(queryClient, boardKeys.detail(boardId))
      void invalidateWorkspaceBoards(queryClient, workspaceId)
      toastManager.add({ title: `Deleted ${name}.` })
    },
    onError: error => fail(error, "Couldn't delete the board."),
  })
}

type BoardMove = {
  from: string
  to: { id: string, name: string }
}

export function useMoveBoard(boardId: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const gone = useBoardGone()
  return useMutation({
    mutationFn: async ({ to }: BoardMove) => moveBoard(boardId, { workspaceId: to.id }),
    meta: {
      lostChange: ({ to }: BoardMove) => `Move the board to ${to.name}`,
    },
    onSuccess: async (board, { from, to }) => {
      void invalidateWorkspaceBoards(queryClient, from)
      void invalidateWorkspaceBoards(queryClient, board.workspaceId)
      if (await refetchFindsBoardGone(queryClient, boardId)) {
        router.replace(workspaceHref(from))
      }
      else {
        setBoardView(queryClient, boardId, view => ({
          ...view,
          workspaceId: board.workspaceId,
        }))
        router.replace(boardHref(board.workspaceId, boardId))
      }
      toastManager.add({ title: `Moved to ${to.name}.` })
    },
    onError: (error, { from, to }) => {
      if (gone(error, from))
        return
      if (error instanceof ApiError && error.status === 403) {
        invalidateBoardAbilities(queryClient, boardId)
        invalidateWorkspaceAbilities(queryClient, to.id)
      }
    },
  })
}
