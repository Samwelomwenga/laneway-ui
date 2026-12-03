import type { PagedResponse } from "@/types/api/paging"
import type { Workspace, WorkspaceSummary } from "@/types/api/workspace"
import { apiClient } from "@/lib/api/client"

export async function listWorkspaces(pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<Workspace | WorkspaceSummary>> {
  return apiClient.getPage("/workspaces", {
    params: { pageNumber },
    signal,
  })
}
