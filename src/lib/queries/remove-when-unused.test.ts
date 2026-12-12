import { QueryClient, QueryObserver } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { removeWhenUnused } from "@/lib/queries/remove-when-unused"

const KEY = ["boards", "detail", "b1"] as const

function seeded() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(KEY, { name: "Roadmap" })
  return queryClient
}

describe("removeWhenUnused", () => {
  it("keeps a watched query, without refetching it, until its last reader leaves", () => {
    const queryClient = seeded()
    const queryFn = vi.fn(async () => ({ name: "Roadmap" }))
    const observer = new QueryObserver(queryClient, { queryKey: KEY, queryFn, staleTime: Infinity })
    const unsubscribe = observer.subscribe(() => {})

    removeWhenUnused(queryClient, KEY)
    expect(queryClient.getQueryData(KEY)).toEqual({ name: "Roadmap" })

    unsubscribe()
    expect(queryClient.getQueryData(KEY)).toBeUndefined()
    expect(queryFn).not.toHaveBeenCalled()
  })

  it("removes a query nobody reads at once", () => {
    const queryClient = seeded()

    removeWhenUnused(queryClient, KEY)

    expect(queryClient.getQueryData(KEY)).toBeUndefined()
  })
})
