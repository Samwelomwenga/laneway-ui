import type { QueryClient } from "@tanstack/react-query"
import type { BoardSnapshot, CachedBoardView } from "@/types/board"
import { toastManager } from "@/components/ui/toast"
import { ApiError, SessionEndedError } from "@/lib/api/errors"
import { boardKeys } from "@/lib/queries/keys"

type Patch = (view: CachedBoardView) => CachedBoardView

/** laneway-api answers 404 both when a board is gone and when the caller lost read access to it. */
export function isBoardGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

export function readBoard(queryClient: QueryClient, boardId: string): CachedBoardView | undefined {
  return queryClient.getQueryData<CachedBoardView>(boardKeys.detail(boardId))
}

export function updateBoard(queryClient: QueryClient, boardId: string, patch: Patch): void {
  queryClient.setQueryData<CachedBoardView>(boardKeys.detail(boardId), view => view && patch(view))
}

export async function patchBoard(queryClient: QueryClient, boardId: string, patch: Patch): Promise<BoardSnapshot> {
  await queryClient.cancelQueries({
    queryKey: boardKeys.detail(boardId),
  })
  const previous = readBoard(queryClient, boardId)
  updateBoard(queryClient, boardId, patch)
  return { previous }
}

export function restoreBoard(queryClient: QueryClient, boardId: string, snapshot: BoardSnapshot | undefined): void {
  if (snapshot?.previous !== undefined) {
    queryClient.setQueryData(boardKeys.detail(boardId), snapshot.previous)
  }
  refetchBoard(queryClient, boardId)
}

export function refetchBoard(queryClient: QueryClient, boardId: string): void {
  void queryClient.invalidateQueries({
    queryKey: boardKeys.detail(boardId),
  })
}

/**
 * A 403 or 409 carries laneway-api's own reason, such as an observer's role or an archived list, so it beats `fallback`.
 * A move passes only 403, because its fallback already says the item went back.
 */
export function toastWriteFailure(error: Error, fallback: string, apiStatuses: readonly number[] = [403, 409]): void {
  const title = writeFailureMessage(error, fallback, apiStatuses)
  if (title !== undefined)
    toastManager.add({ title, type: "error" })
}

/** `undefined` when the session ended, since signing in again already says why. */
export function writeFailureMessage(error: Error, fallback: string, apiStatuses: readonly number[]): string | undefined {
  if (error instanceof SessionEndedError)
    return undefined
  return error instanceof ApiError && apiStatuses.includes(error.status)
    ? error.message
    : fallback
}
