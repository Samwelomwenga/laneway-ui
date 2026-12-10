import type { QueryClient } from "@tanstack/react-query"
import { queryOptions, useQuery } from "@tanstack/react-query"
import { toAbility } from "@/lib/abilities"
import { getBoardAbilities } from "@/lib/api/abilities"
import { boardAbilityKeys } from "@/lib/queries/keys"

const boardAbilityQueries = {
  detail: (boardId: string) => queryOptions({
    queryKey: boardAbilityKeys.detail(boardId),
    queryFn: async ({ signal }) => getBoardAbilities(boardId, signal),
  }),
}

export function invalidateBoardAbilities(queryClient: QueryClient, boardId: string): void {
  void queryClient.invalidateQueries({
    queryKey: boardAbilityQueries.detail(boardId).queryKey,
  })
}

export function useBoardAbility(boardId: string) {
  const abilities = useQuery(boardAbilityQueries.detail(boardId))
  const rules = abilities.data?.rules
  const ability = rules && toAbility(rules)
  return {
    ability,
    role: abilities.data?.role,
    error: abilities.error,
    refetch: abilities.refetch,
  }
}
