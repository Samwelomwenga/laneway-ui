import type { QueryClient, QueryKey } from "@tanstack/react-query"
import { hashKey } from "@tanstack/react-query"

/** Removing a query a mounted reader still watches makes that reader fetch it again, so wait for the reader to leave. */
export function removeWhenUnused(queryClient: QueryClient, queryKey: QueryKey): void {
  const cache = queryClient.getQueryCache()
  const query = cache.find({ queryKey, exact: true })
  if (query === undefined)
    return
  if (query.getObserversCount() === 0) {
    cache.remove(query)
    return
  }
  const unsubscribe = cache.subscribe((event) => {
    if (event.type !== "observerRemoved" || event.query.queryHash !== hashKey(queryKey))
      return
    if (event.query.getObserversCount() === 0) {
      unsubscribe()
      cache.remove(event.query)
    }
  })
}
