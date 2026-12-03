import type { List, ListChange, NewList } from "@/types/api/list"
import { apiClient } from "@/lib/api/client"

export async function createList(boardId: string, list: NewList): Promise<List> {
  return apiClient.post(`/boards/${encodeURIComponent(boardId)}/lists`, list)
}

export async function updateList(listId: string, change: ListChange): Promise<List> {
  return apiClient.put(`/lists/${encodeURIComponent(listId)}`, change)
}

export async function archiveList(listId: string): Promise<void> {
  await apiClient.put(`/lists/${encodeURIComponent(listId)}/archived`, { value: true })
}
