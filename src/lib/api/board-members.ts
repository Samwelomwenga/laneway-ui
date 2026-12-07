import type { BoardMember, BoardRole } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

function memberPath(boardId: string, userId: string) {
  return `/boards/${encodeURIComponent(boardId)}/members/${encodeURIComponent(userId)}`
}

export async function listBoardMembers(boardId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<BoardMember>> {
  return apiClient.getPage(`/boards/${encodeURIComponent(boardId)}/members`, {
    params: { pageNumber },
    signal,
  })
}

export async function updateBoardMember(boardId: string, userId: string, role: BoardRole): Promise<BoardMember> {
  return apiClient.put(memberPath(boardId, userId), { role })
}

export async function removeBoardMember(boardId: string, userId: string): Promise<void> {
  await apiClient.delete(memberPath(boardId, userId))
}
