import type { InfiniteData } from "@tanstack/react-query"
import type { Board } from "@/types/api/board"
import type { PagedResponse } from "@/types/api/paging"
import type { BoardSummary } from "@/types/board"

type BoardPages = {
  boards: BoardSummary[]
  /** From page 1, so it counts every board the filters match. */
  totalCount: number
}

export function toBoardPages({ pages }: InfiniteData<PagedResponse<Board>>): BoardPages {
  return {
    boards: pages.flatMap(page => page.data.map(({ id, name, visibility, isArchived }) => ({ id, name, visibility, isArchived }))),
    totalCount: pages[0]?.pagination.totalCount ?? 0,
  }
}
