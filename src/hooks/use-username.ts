import { queryOptions } from "@tanstack/react-query"
import { usernameAvailable } from "@/lib/api/auth"
import { usernameKeys } from "@/lib/queries/keys"

const DEBOUNCE_MS = 400

async function debounce(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(signal.reason)
    }, { once: true })
  })
}

export const usernameQueries = {
  available: (name: string) => queryOptions({
    queryKey: usernameKeys.available(name),
    queryFn: async ({ signal }) => {
      await debounce(DEBOUNCE_MS, signal)
      return usernameAvailable(name, { signal })
    },
    retry: false,
    staleTime: 30_000,
  }),
}
