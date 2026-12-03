import type { InfiniteData } from "@tanstack/react-query"
import type { PagedResponse } from "@/types/api/paging"
import type { Workspace, WorkspaceSummary } from "@/types/api/workspace"
import type { WorkspaceItem } from "@/types/workspace"

/** laneway-api leaves `visibility` off a workspace the user only reaches through a board. */
function isBoardOnly(workspace: Workspace | WorkspaceSummary): boolean {
  return !("visibility" in workspace)
}

export function toWorkspaceItems({ pages }: InfiniteData<PagedResponse<Workspace | WorkspaceSummary>>): WorkspaceItem[] {
  return pages.flatMap(page => page.data.map(workspace => ({
    id: workspace.id,
    name: workspace.name,
    boardOnly: isBoardOnly(workspace),
  })))
}
