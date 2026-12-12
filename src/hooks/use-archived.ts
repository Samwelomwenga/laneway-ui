import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query"
import type { Card } from "@/types/api/card"
import type { List } from "@/types/api/list"
import type { PagedResponse } from "@/types/api/paging"
import type { ArchivedItem, ArchivedItemRef, ArchivedKind } from "@/types/archived"
import { infiniteQueryOptions, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { listArchivedCards } from "@/lib/api/boards"
import { deleteCard, restoreCard } from "@/lib/api/cards"
import { deleteList, listArchivedLists, restoreList } from "@/lib/api/lists"
import { refetchBoard, toastWriteFailure } from "@/lib/board/board-writes"
import { archivedKeys, boardKeys, cardKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { removeWhenUnused } from "@/lib/queries/remove-when-unused"
import { runScoped } from "@/lib/queries/scoped-mutation"

type ArchivedPages = InfiniteData<PagedResponse<{ id: string }>>

type Snapshot = { previous: [QueryKey, ArchivedPages | undefined][] }

const archivedQueries = {
  cards: (boardId: string, searchTerm: string | undefined) => infiniteQueryOptions({
    queryKey: archivedKeys.infinite({ boardId, kind: "cards", searchTerm }),
    queryFn: async ({ pageParam, signal }) => listArchivedCards(boardId, pageParam, searchTerm, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
  lists: (boardId: string, searchTerm: string | undefined) => infiniteQueryOptions({
    queryKey: archivedKeys.infinite({ boardId, kind: "lists", searchTerm }),
    queryFn: async ({ pageParam, signal }) => listArchivedLists(boardId, pageParam, searchTerm, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

function toCardItems({ pages }: InfiniteData<PagedResponse<Card>>): ArchivedItem[] {
  return pages.flatMap(page => page.data.map(card => ({ id: card.id, name: card.title, listId: card.listId })))
}

function toListItems({ pages }: InfiniteData<PagedResponse<List>>): ArchivedItem[] {
  return pages.flatMap(page => page.data.map(list => ({ id: list.id, name: list.name })))
}

export function useArchivedItems(boardId: string, kind: ArchivedKind, searchTerm: string | undefined) {
  const cards = useInfiniteQuery({
    ...archivedQueries.cards(boardId, searchTerm),
    enabled: kind === "cards",
    select: toCardItems,
  })
  const lists = useInfiniteQuery({
    ...archivedQueries.lists(boardId, searchTerm),
    enabled: kind === "lists",
    select: toListItems,
  })
  return kind === "cards"
    ? cards
    : lists
}

export function invalidateArchived(queryClient: QueryClient, boardId: string, kind?: ArchivedKind): void {
  void queryClient.invalidateQueries({
    queryKey: archivedKeys.infinite(kind === undefined
      ? { boardId }
      : { boardId, kind }),
  })
}

async function dropItem(queryClient: QueryClient, boardId: string, { kind, id }: ArchivedItemRef): Promise<Snapshot> {
  const queryKey = archivedKeys.infinite({ boardId, kind })
  await queryClient.cancelQueries({ queryKey })
  const previous = queryClient.getQueriesData<ArchivedPages>({ queryKey })
  queryClient.setQueriesData<ArchivedPages>({ queryKey }, pages => pages && {
    ...pages,
    pages: pages.pages.map(page => ({
      ...page,
      data: page.data.filter(item => item.id !== id),
    })),
  })
  return { previous }
}

function putBack(queryClient: QueryClient, boardId: string, kind: ArchivedKind, snapshot: Snapshot | undefined): void {
  for (const [queryKey, pages] of snapshot?.previous ?? [])
    queryClient.setQueryData(queryKey, pages)
  invalidateArchived(queryClient, boardId, kind)
}

const ARCHIVED_WRITES = {
  cards: { scope: "card", restore: restoreCard, remove: deleteCard },
  lists: { scope: "list", restore: restoreList, remove: deleteList },
} satisfies Record<ArchivedKind, { scope: string, restore: (id: string) => Promise<void>, remove: (id: string) => Promise<void> }>

function scopeOf({ kind, id }: ArchivedItemRef): string {
  return `${ARCHIVED_WRITES[kind].scope}:${id}`
}

export function useRestoreArchived(boardId: string) {
  const queryClient = useQueryClient()
  return (item: ArchivedItemRef) => {
    runScoped<void, ArchivedItemRef, Snapshot>(queryClient, scopeOf(item), {
      mutationFn: async ({ kind, id }) => ARCHIVED_WRITES[kind].restore(id),
      meta: {
        lostChange: ({ name }: ArchivedItemRef) => `Restore ${name}`,
      },
      onMutate: async variables => dropItem(queryClient, boardId, variables),
      onSuccess: (_reply, { kind, id }) => {
        refetchBoard(queryClient, boardId)
        if (kind === "cards") {
          void queryClient.invalidateQueries({
            queryKey: cardKeys.detail(id),
          })
        }
      },
      onError: (error, { kind, name }, snapshot) => {
        putBack(queryClient, boardId, kind, snapshot)
        toastWriteFailure(error, `Couldn't restore ${name}.`)
      },
    }, item)
  }
}

export function useDeleteArchived(boardId: string) {
  const queryClient = useQueryClient()
  return (item: ArchivedItemRef) => {
    runScoped<void, ArchivedItemRef, Snapshot>(queryClient, scopeOf(item), {
      mutationFn: async ({ kind, id }) => ARCHIVED_WRITES[kind].remove(id),
      meta: {
        lostChange: ({ name }: ArchivedItemRef) => `Delete ${name}`,
      },
      onMutate: async variables => dropItem(queryClient, boardId, variables),
      onSuccess: (_reply, { kind, id }) => {
        if (kind === "cards")
          removeWhenUnused(queryClient, cardKeys.detail(id))
      },
      onError: (error, { kind, name }, snapshot) => {
        putBack(queryClient, boardId, kind, snapshot)
        toastWriteFailure(error, `Couldn't delete ${name}.`)
      },
    }, item)
  }
}

export function useRestoreArchivedCard(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_title: string) => restoreCard(cardId),
    meta: {
      lostChange: (title: string) => `Restore ${title}`,
    },
    onSuccess: async (_reply, title) => {
      await queryClient.invalidateQueries({
        queryKey: boardKeys.detail(boardId),
      })
      void queryClient.invalidateQueries({
        queryKey: cardKeys.detail(cardId),
      })
      invalidateArchived(queryClient, boardId, "cards")
      toastManager.add({ title: `Restored ${title}.` })
    },
  })
}

export function useDeleteArchivedCard(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_title: string) => deleteCard(cardId),
    meta: {
      lostChange: (title: string) => `Delete ${title}`,
    },
    onSuccess: (_reply, title) => {
      removeWhenUnused(queryClient, cardKeys.detail(cardId))
      invalidateArchived(queryClient, boardId, "cards")
      toastManager.add({ title: `Deleted ${title}.` })
    },
  })
}
