import type { List } from "@/types/api/list"
import type { BoardSnapshot } from "@/types/board"
import { useQueryClient } from "@tanstack/react-query"
import { archiveList, createList, updateList } from "@/lib/api/lists"
import { addPendingList, removeList, renameList, settleList } from "@/lib/board/board-cache"
import { patchBoard, readBoard, refetchBoard, restoreBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { runScoped } from "@/lib/queries/scoped-mutation"

type ListName = { name: string }

type ListRename = { listId: string, from: string, name: string }

type ListRef = { listId: string, name: string }

export function useCreateList(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: ListName) => {
    runScoped<List, ListName, { pendingId: string }>(queryClient, `list-create:${boardId}`, {
      mutationFn: async ({ name }) => createList(boardId, { name }),
      meta: {
        lostChange: ({ name }: ListName) => `Add the list ${name}`,
      },
      onMutate: async ({ name }) => {
        const pendingId = `pending-${crypto.randomUUID()}`
        await patchBoard(queryClient, boardId, view => addPendingList(view, pendingId, name))
        return { pendingId }
      },
      onSuccess: (list, _variables, context) => {
        updateBoard(queryClient, boardId, view => settleList(view, context.pendingId, list))
      },
      onError: (error, { name }, context) => {
        if (context !== undefined) {
          updateBoard(queryClient, boardId, view => removeList(view, context.pendingId))
        }
        refetchBoard(queryClient, boardId)
        toastWriteFailure(error, `Couldn't add ${name}.`)
      },
    }, variables)
  }
}

export function useRenameList(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: ListRename) => {
    runScoped<List, ListRename, BoardSnapshot>(queryClient, `list:${variables.listId}`, {
      mutationFn: async ({ listId, name }) => {
        const color = readBoard(queryClient, boardId)?.lists.find(list => list.id === listId)?.color ?? null
        return updateList(listId, { name, color })
      },
      meta: {
        lostChange: ({ from, name }: ListRename) => `Rename the list ${from} to ${name}`,
      },
      onMutate: async ({ listId, name }) => patchBoard(queryClient, boardId, view => renameList(view, listId, name)),
      onError: (error, { from }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, `Couldn't rename ${from}.`)
      },
    }, variables)
  }
}

export function useArchiveList(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: ListRef) => {
    runScoped<void, ListRef, BoardSnapshot>(queryClient, `list:${variables.listId}`, {
      mutationFn: async ({ listId }) => archiveList(listId),
      meta: {
        lostChange: ({ name }: ListRef) => `Archive the list ${name}`,
      },
      onMutate: async ({ listId }) => patchBoard(queryClient, boardId, view => removeList(view, listId)),
      onError: (error, { name }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, `Couldn't archive ${name}.`)
      },
    }, variables)
  }
}
