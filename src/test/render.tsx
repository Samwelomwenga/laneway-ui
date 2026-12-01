import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render } from "@testing-library/react"
import { vi } from "vitest"

export function renderWithQueries(ui: ReactNode): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
  return queryClient
}

export const postedAuthMessages: unknown[] = []

export function stubBroadcastChannel(): void {
  vi.stubGlobal("BroadcastChannel", class {
    postMessage(message: unknown) {
      postedAuthMessages.push(message)
    }

    addEventListener() {}
    removeEventListener() {}
  })
}
