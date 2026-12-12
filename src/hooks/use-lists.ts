import type { List } from "@/types/api/list"
import type { BoardSnapshot } from "@/types/board"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { invalidateArchived } from "@/hooks/use-archived"
import { archiveList, createList, getList, moveList, updateList } from "@/lib/api/lists"
import { addPendingList, listDestination, listSlot, placeList, relocateList, removeList, renameList, settleList } from "@/lib/board/board-cache"
import { patchBoard, readBoard, refetchBoard, restoreBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"
import { listKeys } from "@/lib/queries/keys"
import { runScoped } from "@/lib/queries/scoped-mutation"

type ListName = { name: string }

type ListRename = { listId: string, from: string, name: string }

type ListRef = { listId: string, name: string }

type ListMoveRequest = ListRef & { index: number }

const listMoveKey = (listId: string) => ["move", "list", listId]

export function useMoveList(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: ListMoveRequest) => {
    runScoped<List, ListMoveRequest, BoardSnapshot>(queryClient, `list:${variables.listId}`, {
      mutationKey: listMoveKey(variables.listId),
      mutationFn: async ({ listId, index }) => {
        const { siblings, index: at } = listDestination(readBoard(queryClient, boardId), listId, index)
        return moveList(listId, {
          boardId,
          ...anchorFor(siblings, at),
        })
      },
      meta: {
        lostChange: ({ name }: ListMoveRequest) => `Move the list ${name}`,
      },
      onMutate: async ({ listId, index }) => patchBoard(queryClient, boardId, view => relocateList(view, listId, index)),
      onSuccess: (list, { listId }) => {
        if (queryClient.isMutating({
          mutationKey: listMoveKey(listId),
        }) > 1) {
          return
        }
        const slot = listSlot(readBoard(queryClient, boardId), listId)
        if (!slot)
          return
        if (wasRenumbered(slot.siblings, slot.index, list.position))
          refetchBoard(queryClient, boardId)
        else
          updateBoard(queryClient, boardId, view => placeList(view, listId, list.position))
      },
      onError: (error, { name }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, `Couldn't move ${name}. It's back in place.`, [403])
      },
    }, variables)
  }
}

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
      onSuccess: () => invalidateArchived(queryClient, boardId, "lists"),
      onError: (error, { name }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, `Couldn't archive ${name}.`)
      },
    }, variables)
  }
}

/** The name is `null` when the list sits on another board. */
export function useListNameOnBoard(boardId: string, listId: string | undefined) {
  return useQuery({
    queryKey: listKeys.detail(listId ?? ""),
    queryFn: async ({ signal }) => getList(listId ?? "", signal),
    enabled: listId !== undefined,
    select: list => list.boardId === boardId
      ? list.name
      : null,
  })
}
