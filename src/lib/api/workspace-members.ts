import type { AddedWorkspaceMember, AddMemberRequest, WorkspaceInvite, WorkspaceMember, WorkspaceRole } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

function workspacePath(workspaceId: string) {
  return `/workspaces/${encodeURIComponent(workspaceId)}`
}

function memberPath(workspaceId: string, userId: string) {
  return `${workspacePath(workspaceId)}/members/${encodeURIComponent(userId)}`
}

export async function listWorkspaceMembers(workspaceId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<WorkspaceMember>> {
  return apiClient.getPage(`${workspacePath(workspaceId)}/members`, {
    params: { pageNumber },
    signal,
  })
}

export async function addWorkspaceMember(workspaceId: string, request: AddMemberRequest<WorkspaceRole>): Promise<AddedWorkspaceMember> {
  return apiClient.post(`${workspacePath(workspaceId)}/members`, request)
}

export async function updateWorkspaceMember(workspaceId: string, userId: string, role: WorkspaceRole): Promise<WorkspaceMember> {
  return apiClient.put(memberPath(workspaceId, userId), { role })
}

export async function removeWorkspaceMember(workspaceId: string, userId: string): Promise<void> {
  await apiClient.delete(memberPath(workspaceId, userId))
}

export async function listWorkspaceInvites(workspaceId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<WorkspaceInvite>> {
  return apiClient.getPage(`${workspacePath(workspaceId)}/invites`, {
    params: { pageNumber },
    signal,
  })
}

export async function revokeWorkspaceInvite(workspaceId: string, inviteId: string): Promise<void> {
  await apiClient.delete(`${workspacePath(workspaceId)}/invites/${encodeURIComponent(inviteId)}`)
}
