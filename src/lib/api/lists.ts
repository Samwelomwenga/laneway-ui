import type { List, ListChange, ListMove, NewList } from "@/types/api/list"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

export async function getList(listId: string, signal?: AbortSignal): Promise<List> {
  return apiClient.get(`/lists/${encodeURIComponent(listId)}`, { signal })
}

export async function createList(boardId: string, list: NewList): Promise<List> {
  return apiClient.post(`/boards/${encodeURIComponent(boardId)}/lists`, list)
}

export async function updateList(listId: string, change: ListChange): Promise<List> {
  return apiClient.put(`/lists/${encodeURIComponent(listId)}`, change)
}

export async function moveList(listId: string, move: ListMove): Promise<List> {
  return apiClient.put(`/lists/${encodeURIComponent(listId)}/position`, move)
}

export async function archiveList(listId: string): Promise<void> {
  await apiClient.put(`/lists/${encodeURIComponent(listId)}/archived`, { value: true })
}

export async function listArchivedLists(boardId: string, pageNumber: number, searchTerm: string | undefined, signal?: AbortSignal): Promise<PagedResponse<List>> {
  return apiClient.getPage(`/boards/${encodeURIComponent(boardId)}/lists`, {
    params: { pageNumber, archived: "Only", searchTerm },
    signal,
  })
}

export async function restoreList(listId: string): Promise<void> {
  await apiClient.put(`/lists/${encodeURIComponent(listId)}/archived`, { value: false })
}

export async function deleteList(listId: string): Promise<void> {
  await apiClient.delete(`/lists/${encodeURIComponent(listId)}`)
}
