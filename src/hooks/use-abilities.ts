import type { QueryClient } from "@tanstack/react-query"
import type { Abilities } from "@/types/api/membership"
import { queryOptions, skipToken, useQueries, useQuery } from "@tanstack/react-query"
import { toAbility } from "@/lib/abilities"
import { getBoardAbilities, getWorkspaceAbilities } from "@/lib/api/abilities"
import { isBoardGone } from "@/lib/board/board-writes"
import { boardAbilityKeys, workspaceAbilityKeys } from "@/lib/queries/keys"

const boardAbilityQueries = {
  detail: (boardId: string) => queryOptions({
    queryKey: boardAbilityKeys.detail(boardId),
    queryFn: async ({ signal }) => getBoardAbilities(boardId, signal),
  }),
}

const workspaceAbilityQueries = {
  detail: (workspaceId: string) => queryOptions({
    queryKey: workspaceAbilityKeys.detail(workspaceId),
    queryFn: async ({ signal }) => getWorkspaceAbilities(workspaceId, signal),
  }),
}

export function invalidateBoardAbilities(queryClient: QueryClient, boardId: string): void {
  void queryClient.invalidateQueries({
    queryKey: boardAbilityQueries.detail(boardId).queryKey,
  })
}

export async function refetchFindsBoardGone(queryClient: QueryClient, boardId: string): Promise<boolean> {
  try {
    await queryClient.query({
      ...boardAbilityQueries.detail(boardId),
      staleTime: 0,
    })
    return false
  }
  catch (error) {
    return isBoardGone(error)
  }
}

export function invalidateWorkspaceAbilities(queryClient: QueryClient, workspaceId: string): void {
  void queryClient.invalidateQueries({
    queryKey: workspaceAbilityQueries.detail(workspaceId).queryKey,
  })
}

export function dropWorkspaceAbilities(queryClient: QueryClient, workspaceId: string): void {
  queryClient.removeQueries({
    queryKey: workspaceAbilityQueries.detail(workspaceId).queryKey,
  })
}

function toAbilityState(data: Abilities | undefined) {
  return {
    ability: data && toAbility(data.rules),
    role: data?.role,
  }
}

export function useBoardAbility(boardId: string) {
  const abilities = useQuery(boardAbilityQueries.detail(boardId))
  return {
    ...toAbilityState(abilities.data),
    error: abilities.error,
    refetch: abilities.refetch,
  }
}

export function useWorkspaceAbility(workspaceId: string | undefined) {
  const options = workspaceAbilityQueries.detail(workspaceId ?? "")
  const abilities = useQuery({
    ...options,
    queryFn: workspaceId === undefined
      ? skipToken
      : options.queryFn,
  })
  return {
    ...toAbilityState(abilities.data),
    error: abilities.error,
    refetch: abilities.refetch,
  }
}

export function useWorkspaceAbilities(workspaceIds: readonly string[]) {
  return useQueries({
    queries: workspaceIds.map(workspaceId => workspaceAbilityQueries.detail(workspaceId)),
    combine: results => new Map(results.map((result, index) => [
      workspaceIds[index],
      {
        ...toAbilityState(result.data),
        error: result.error,
      },
    ])),
  })
}
