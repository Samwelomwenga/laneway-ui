import type { MutationObserverOptions, QueryClient } from "@tanstack/react-query"
import { MutationObserver } from "@tanstack/react-query"

/**
 * Runs one mutation under `scope`. TanStack reads a mutation's scope when it builds it, so a hook that
 * serves many lists or cards needs an observer per call to give each its own queue.
 */
export function runScoped<TData, TVariables, TContext>(
  queryClient: QueryClient,
  scope: string,
  options: MutationObserverOptions<TData, Error, TVariables, TContext>,
  variables: TVariables,
): void {
  const observer = new MutationObserver(queryClient, {
    ...options,
    scope: { id: scope },
  })
  observer.mutate(variables).catch(() => {})
}
