import type { QueryClient } from "@tanstack/react-query"
import { queryOptions } from "@tanstack/react-query"
import { usernameAvailable } from "@/lib/api/auth"
import { suggestUsernames } from "@/lib/auth/username"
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

export async function suggestUsername(email: string, queryClient: QueryClient, signal: AbortSignal): Promise<string> {
  for (const name of suggestUsernames(email)) {
    const available = await usernameAvailable(name, { signal }).catch(() => null)
    if (available === null) {
      return name
    }
    queryClient.setQueryData(usernameQueries.available(name).queryKey, available)
    if (available) {
      return name
    }
  }
  return ""
}
