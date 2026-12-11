import type { NewWorkspace } from "@/types/api/workspace"
import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { createWorkspace, getWorkspace, listWorkspaces } from "@/lib/api/workspaces"
import { workspaceKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { workspaceHref } from "@/lib/routes"
import { toWorkspaceItems } from "@/lib/workspace-pages"

const workspaceQueries = {
  infinite: () => infiniteQueryOptions({
    queryKey: workspaceKeys.infinite(),
    queryFn: async ({ pageParam, signal }) => listWorkspaces(pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
  detail: (workspaceId: string) => queryOptions({
    queryKey: workspaceKeys.detail(workspaceId),
    queryFn: async ({ signal }) => getWorkspace(workspaceId, signal),
  }),
}

export function useWorkspaces() {
  return useInfiniteQuery({
    ...workspaceQueries.infinite(),
    select: toWorkspaceItems,
  })
}

export function useWorkspace(workspaceId: string) {
  return useQuery(workspaceQueries.detail(workspaceId))
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: createWorkspace,
    meta: {
      lostChange: (workspace: NewWorkspace) => `Create the workspace ${workspace.name}`,
    },
    onSuccess: (workspace) => {
      void queryClient.invalidateQueries({
        queryKey: workspaceKeys.infinite(),
      })
      router.replace(workspaceHref(workspace.id))
    },
  })
}
