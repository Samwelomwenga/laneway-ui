import type { PagedResponse } from "@/types/api/paging"
import type { NewWorkspace, Workspace, WorkspaceChange, WorkspaceSummary } from "@/types/api/workspace"
import { apiClient } from "@/lib/api/client"

export async function createWorkspace(workspace: NewWorkspace): Promise<Workspace> {
  return apiClient.post("/workspaces", workspace)
}

export async function listWorkspaces(pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<Workspace | WorkspaceSummary>> {
  return apiClient.getPage("/workspaces", {
    params: { pageNumber, sort: "-createdAt" },
    signal,
  })
}

export async function getWorkspace(workspaceId: string, signal?: AbortSignal): Promise<Workspace | WorkspaceSummary> {
  return apiClient.get(`/workspaces/${encodeURIComponent(workspaceId)}`, { signal })
}

export async function updateWorkspace(workspaceId: string, change: WorkspaceChange): Promise<Workspace> {
  return apiClient.put(`/workspaces/${encodeURIComponent(workspaceId)}`, change)
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  await apiClient.delete(`/workspaces/${encodeURIComponent(workspaceId)}`)
}
