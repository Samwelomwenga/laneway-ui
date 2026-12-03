import type { ArchiveFilter, Board, BoardVisibility } from "@/types/api/board"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

export type BoardSearch = {
  searchTerm?: string
  archived?: ArchiveFilter
  visibility?: BoardVisibility
}

export async function listBoards(workspaceId: string, pageNumber: number, search: BoardSearch, signal?: AbortSignal): Promise<PagedResponse<Board>> {
  return apiClient.getPage(`/workspaces/${encodeURIComponent(workspaceId)}/boards`, {
    params: { pageNumber, ...search },
    signal,
  })
}
