import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render } from "@testing-library/react"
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

const listeners = new Set<(event: MessageEvent<unknown>) => void>()

export function stubBroadcastChannel(): void {
  vi.stubGlobal("BroadcastChannel", class {
    postMessage(message: unknown) {
      postedAuthMessages.push(message)
    }

    addEventListener(_: string, listener: (event: MessageEvent<unknown>) => void) {
      listeners.add(listener)
    }

    removeEventListener(_: string, listener: (event: MessageEvent<unknown>) => void) {
      listeners.delete(listener)
    }
  })
}

export function hearFromAnotherTab(data: unknown): void {
  act(() => {
    for (const listener of listeners) {
      listener(new MessageEvent("message", { data }))
    }
  })
}
