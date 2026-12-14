import type { InfiniteData, QueryClient } from "@tanstack/react-query"
import type { PagedResponse } from "@/types/api/paging"
import type { NewWorkspace, Workspace, WorkspaceChange, WorkspaceSummary } from "@/types/api/workspace"
import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toastManager } from "@/components/ui/toast"
import { dropWorkspaceAbilities } from "@/hooks/use-abilities"
import { createWorkspace, deleteWorkspace, getWorkspace, listWorkspaces, updateWorkspace } from "@/lib/api/workspaces"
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

type WorkspacePages = InfiniteData<PagedResponse<Workspace | WorkspaceSummary>>

export function useUpdateWorkspace(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (change: WorkspaceChange) => updateWorkspace(workspaceId, change),
    meta: {
      lostChange: () => "Change the workspace",
      successToast: "Saved the workspace.",
    },
    onSuccess: (workspace) => {
      queryClient.setQueryData(workspaceKeys.detail(workspaceId), workspace)
      queryClient.setQueryData<WorkspacePages>(workspaceKeys.infinite(), pages => pages && {
        ...pages,
        pages: pages.pages.map(page => ({
          ...page,
          data: page.data.map(entry => entry.id === workspaceId
            ? workspace
            : entry),
        })),
      })
    },
  })
}

async function refetchWorkspacesBeforeHome(queryClient: QueryClient): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: workspaceKeys.root })
}

export function useDeleteWorkspace(workspaceId: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: async (_workspace: { name: string }) => deleteWorkspace(workspaceId),
    meta: {
      lostChange: ({ name }: { name: string }) => `Delete ${name}`,
    },
    onSuccess: async (_reply, { name }) => {
      await refetchWorkspacesBeforeHome(queryClient)
      router.replace("/")
      dropWorkspaceAbilities(queryClient, workspaceId)
      toastManager.add({ title: `Deleted ${name}.` })
    },
  })
}
