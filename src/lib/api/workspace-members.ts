import type { WorkspaceMember } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

export async function listWorkspaceMembers(workspaceId: string, pageNumber: number, signal?: AbortSignal): Promise<PagedResponse<WorkspaceMember>> {
  return apiClient.getPage(`/workspaces/${encodeURIComponent(workspaceId)}/members`, {
    params: { pageNumber },
    signal,
  })
}
