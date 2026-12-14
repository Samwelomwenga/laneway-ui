import type { ArchiveFilter, Board, BoardChange, BoardMoveRequest, BoardSettings, BoardView, BoardVisibility, NewBoard } from "@/types/api/board"
import type { Card } from "@/types/api/card"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

export type BoardSearch = {
  searchTerm?: string
  archived?: ArchiveFilter
  visibility?: BoardVisibility
}

export async function createBoard(workspaceId: string, board: NewBoard): Promise<Board> {
  return apiClient.post(`/workspaces/${encodeURIComponent(workspaceId)}/boards`, board)
}

export async function getBoard(boardId: string, signal?: AbortSignal): Promise<BoardView> {
  return apiClient.get(`/boards/${encodeURIComponent(boardId)}`, { signal })
}

export async function listBoards(workspaceId: string, pageNumber: number, search: BoardSearch, signal?: AbortSignal): Promise<PagedResponse<Board>> {
  return apiClient.getPage(`/workspaces/${encodeURIComponent(workspaceId)}/boards`, {
    params: { pageNumber, ...search },
    signal,
  })
}

export async function updateBoard(boardId: string, change: BoardChange): Promise<Board> {
  return apiClient.put(`/boards/${encodeURIComponent(boardId)}`, change)
}

export async function getBoardSettings(boardId: string, signal?: AbortSignal): Promise<BoardSettings> {
  return apiClient.get(`/boards/${encodeURIComponent(boardId)}/settings`, { signal })
}

export async function updateBoardSettings(boardId: string, settings: BoardSettings): Promise<BoardSettings> {
  return apiClient.put(`/boards/${encodeURIComponent(boardId)}/settings`, settings)
}

export async function setBoardArchived(boardId: string, value: boolean): Promise<void> {
  await apiClient.put(`/boards/${encodeURIComponent(boardId)}/archived`, { value })
}

export async function deleteBoard(boardId: string): Promise<void> {
  await apiClient.delete(`/boards/${encodeURIComponent(boardId)}`)
}

export async function listArchivedCards(boardId: string, pageNumber: number, searchTerm: string | undefined, signal?: AbortSignal): Promise<PagedResponse<Card>> {
  return apiClient.getPage(`/boards/${encodeURIComponent(boardId)}/cards`, {
    params: { pageNumber, archived: "Only", searchTerm },
    signal,
  })
}

export async function moveBoard(boardId: string, request: BoardMoveRequest): Promise<Board> {
  return apiClient.put(`/boards/${encodeURIComponent(boardId)}/workspace`, request)
}
