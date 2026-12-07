import type { PagedResponse } from "@/types/api/paging"
import type { NewWorkspace, Workspace, WorkspaceSummary } from "@/types/api/workspace"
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
