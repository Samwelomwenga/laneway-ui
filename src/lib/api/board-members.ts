import type { AddedBoardMember, AddMemberRequest, BoardInvite, BoardMember, BoardRole } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

function boardPath(boardId: string) {
  return `/boards/${encodeURIComponent(boardId)}`
}

function memberPath(boardId: string, userId: string) {
  return `${boardPath(boardId)}/members/${encodeURIComponent(userId)}`
}

export async function listBoardMembers(boardId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<BoardMember>> {
  return apiClient.getPage(`${boardPath(boardId)}/members`, {
    params: { pageNumber },
    signal,
  })
}

export async function addBoardMember(boardId: string, request: AddMemberRequest<BoardRole>): Promise<AddedBoardMember> {
  return apiClient.post(`${boardPath(boardId)}/members`, request)
}

export async function updateBoardMember(boardId: string, userId: string, role: BoardRole): Promise<BoardMember> {
  return apiClient.put(memberPath(boardId, userId), { role })
}

export async function removeBoardMember(boardId: string, userId: string): Promise<void> {
  await apiClient.delete(memberPath(boardId, userId))
}

export async function listBoardInvites(boardId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<BoardInvite>> {
  return apiClient.getPage(`${boardPath(boardId)}/invites`, {
    params: { pageNumber },
    signal,
  })
}

export async function revokeBoardInvite(boardId: string, inviteId: string): Promise<void> {
  await apiClient.delete(`${boardPath(boardId)}/invites/${encodeURIComponent(inviteId)}`)
}
