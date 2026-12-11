import type { QueryClient, QueryKey } from "@tanstack/react-query"
import type { ActivityEntry } from "@/types/api/activity"
import type { Profile } from "@/types/api/user"
import type { BoardSnapshot } from "@/types/board"
import type { ActivityPages, CommentWriteOutcome } from "@/types/conversation"
import { useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { cardFeedsKey } from "@/hooks/use-activity"
import { pendingCommentId } from "@/lib/activity/conversation"
import { createComment, deleteComment, editComment } from "@/lib/api/comments"
import { ApiError } from "@/lib/api/errors"
import { shiftCommentCount } from "@/lib/board/board-cache"
import { patchBoard, readBoard, restoreBoard, toastWriteFailure } from "@/lib/board/board-writes"
import { profileKeys } from "@/lib/queries/keys"
import { runScopedAsync } from "@/lib/queries/scoped-mutation"

type FeedsSnapshot = Array<[QueryKey, ActivityPages | undefined]>

type CommentSnapshot = BoardSnapshot & { feeds: FeedsSnapshot }

const ALREADY_DELETED = "That comment was already deleted."

async function patchFeeds(queryClient: QueryClient, cardId: string, change: (entries: ActivityEntry[], pageIndex: number) => ActivityEntry[]): Promise<FeedsSnapshot> {
  const queryKey = cardFeedsKey(cardId)
  await queryClient.cancelQueries({ queryKey })
  const feeds = queryClient.getQueriesData<ActivityPages>({ queryKey })
  setFeeds(queryClient, cardId, change)
  return feeds
}

function setFeeds(queryClient: QueryClient, cardId: string, change: (entries: ActivityEntry[], pageIndex: number) => ActivityEntry[]): void {
  queryClient.setQueriesData<ActivityPages>({
    queryKey: cardFeedsKey(cardId),
  }, feed => feed && {
    ...feed,
    pages: feed.pages.map((page, index) => ({
      ...page,
      data: change(page.data, index),
    })),
  })
}

function restoreFeeds(queryClient: QueryClient, feeds: FeedsSnapshot | undefined): void {
  for (const [queryKey, feed] of feeds ?? [])
    queryClient.setQueryData(queryKey, feed)
}

function dropComment(queryClient: QueryClient, cardId: string, commentId: string): void {
  setFeeds(queryClient, cardId, entries => entries.filter(entry => entry.id !== commentId))
  void queryClient.invalidateQueries({
    queryKey: cardFeedsKey(cardId),
  })
}

function isRefusal(error: unknown): error is ApiError {
  return error instanceof ApiError && (error.status === 403 || (error.status === 409 && error.hasCode("archived")))
}

function isGone(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 404
}

function toastFailure(error: Error, fallback: string): void {
  toastWriteFailure(error, fallback, isRefusal(error)
    ? [error.status]
    : [])
}

function dropIfGone(queryClient: QueryClient, cardId: string, commentId: string, error: Error): boolean {
  if (!isGone(error))
    return false
  dropComment(queryClient, cardId, commentId)
  toastManager.add({ title: ALREADY_DELETED, type: "error" })
  return true
}

function pendingEntry(queryClient: QueryClient, boardId: string, cardId: string, id: string, text: string): ActivityEntry | undefined {
  const profile = queryClient.getQueryData<Profile>(profileKeys.me())
  const board = readBoard(queryClient, boardId)
  const list = board?.lists.find(item => item.cards.some(card => card.id === cardId))
  const card = list?.cards.find(item => item.id === cardId)
  if (!profile || !board || !list || !card)
    return undefined
  return {
    id,
    type: "Comment",
    data: {
      actor: {
        id: profile.id,
        username: profile.username,
        firstName: profile.firstName,
        lastName: profile.lastName,
      },
      workspace: { id: board.workspaceId, name: "" },
      board: { id: board.id, name: board.name },
      list: { id: list.id, name: list.name },
      card: { id: card.id, title: card.title },
    },
    text,
    updatedAt: null,
    createdAt: new Date().toISOString(),
    createdBy: profile.id,
    workspaceId: board.workspaceId,
    boardId: board.id,
    listId: list.id,
    cardId,
    fromWorkspaceId: null,
    fromBoardId: null,
    fromListId: null,
  }
}

type NewComment = { text: string, pendingId: string }

export function useCreateComment(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return async (text: string): Promise<CommentWriteOutcome> => {
    try {
      await runScopedAsync<ActivityEntry, NewComment, CommentSnapshot>(queryClient, `card:${cardId}`, {
        mutationFn: async variables => createComment(cardId, variables.text),
        meta: {
          lostChange: () => "Post your comment",
        },
        onMutate: async ({ text: pendingText, pendingId }) => {
          const pending = pendingEntry(queryClient, boardId, cardId, pendingId, pendingText)
          const feeds = await patchFeeds(queryClient, cardId, (entries, pageIndex) => pending && pageIndex === 0
            ? [pending, ...entries]
            : entries)
          const board = await patchBoard(queryClient, boardId, view => shiftCommentCount(view, cardId, 1))
          return { ...board, feeds }
        },
        onSuccess: (entry, { pendingId }) => {
          setFeeds(queryClient, cardId, entries => entries.map(item => item.id === pendingId
            ? entry
            : item))
        },
        onError: (error, _variables, snapshot) => {
          restoreFeeds(queryClient, snapshot?.feeds)
          restoreBoard(queryClient, boardId, snapshot)
          toastFailure(error, "Couldn't post your comment.")
        },
      }, {
        text,
        pendingId: pendingCommentId(),
      })
      return "done"
    }
    catch (error) {
      return isRefusal(error)
        ? "done"
        : "restore"
    }
  }
}

type CommentEdit = { commentId: string, text: string }

export function useEditComment(cardId: string) {
  const queryClient = useQueryClient()
  return async (variables: CommentEdit): Promise<CommentWriteOutcome> => {
    try {
      await runScopedAsync<ActivityEntry, CommentEdit, FeedsSnapshot>(queryClient, `card:${cardId}`, {
        mutationFn: async ({ commentId, text }) => editComment(commentId, text),
        meta: {
          lostChange: () => "Save your comment edit",
        },
        onMutate: async ({ commentId, text }) => patchFeeds(queryClient, cardId, entries => entries.map(entry => entry.id === commentId
          ? {
              ...entry,
              text,
              updatedAt: new Date().toISOString(),
            }
          : entry)),
        onSuccess: (entry) => {
          setFeeds(queryClient, cardId, entries => entries.map(item => item.id === entry.id
            ? entry
            : item))
        },
        onError: (error, { commentId }, feeds) => {
          restoreFeeds(queryClient, feeds)
          if (!dropIfGone(queryClient, cardId, commentId, error))
            toastFailure(error, "Couldn't save your edit.")
        },
      }, variables)
      return "done"
    }
    catch (error) {
      return isRefusal(error) || isGone(error)
        ? "done"
        : "restore"
    }
  }
}

export function useDeleteComment(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return (commentId: string) => {
    void runScopedAsync<void, string, CommentSnapshot>(queryClient, `card:${cardId}`, {
      mutationFn: async id => deleteComment(id),
      meta: {
        lostChange: () => "Delete your comment",
      },
      onMutate: async (id) => {
        const feeds = await patchFeeds(queryClient, cardId, entries => entries.filter(entry => entry.id !== id))
        const board = await patchBoard(queryClient, boardId, view => shiftCommentCount(view, cardId, -1))
        return { ...board, feeds }
      },
      onError: (error, id, snapshot) => {
        if (dropIfGone(queryClient, cardId, id, error))
          return
        restoreFeeds(queryClient, snapshot?.feeds)
        restoreBoard(queryClient, boardId, snapshot)
        toastFailure(error, "Couldn't delete the comment.")
      },
    }, commentId).catch(() => {})
  }
}
