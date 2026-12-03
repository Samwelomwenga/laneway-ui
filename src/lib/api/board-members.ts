import type { BoardMember } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

export async function listBoardMembers(boardId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<BoardMember>> {
  return apiClient.getPage(`/boards/${encodeURIComponent(boardId)}/members`, {
    params: { pageNumber },
    signal,
  })
}
