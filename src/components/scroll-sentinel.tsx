"use client"

import { useInView } from "@/hooks/use-in-view"

/** The slice of an infinite query that loads more pages. */
export type Paging = {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => unknown
}

/** Loads the next page when it scrolls near view. It goes after the last item of a paged list. */
export function ScrollSentinel({ hasNextPage, isFetchingNextPage, fetchNextPage }: Readonly<Paging>) {
  const ref = useInView<HTMLDivElement>(() => void fetchNextPage(), hasNextPage && !isFetchingNextPage)
  return <div ref={ref} aria-hidden className="h-px w-full shrink-0" />
}
