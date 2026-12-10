import type { MutationObserverOptions, QueryClient } from "@tanstack/react-query"
import { MutationObserver } from "@tanstack/react-query"

/**
 * Runs one mutation under `scope`. TanStack reads a mutation's scope when it builds it, so a hook that
 * serves many lists or cards needs an observer per call to give each its own queue.
 */
export async function runScopedAsync<TData, TVariables, TContext>(
  queryClient: QueryClient,
  scope: string,
  options: MutationObserverOptions<TData, Error, TVariables, TContext>,
  variables: TVariables,
): Promise<TData> {
  const observer = new MutationObserver(queryClient, {
    ...options,
    scope: { id: scope },
  })
  return observer.mutate(variables)
}

export function runScoped<TData, TVariables, TContext>(
  queryClient: QueryClient,
  scope: string,
  options: MutationObserverOptions<TData, Error, TVariables, TContext>,
  variables: TVariables,
): void {
  runScopedAsync(queryClient, scope, options, variables).catch(() => {})
}
