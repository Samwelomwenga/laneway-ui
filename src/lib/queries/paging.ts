import type { PagedResponse } from "@/types/api/paging"

export const FIRST_PAGE = 1

export function nextPageNumber({ pagination }: PagedResponse<unknown>): number | undefined {
  return pagination.hasNextPage
    ? pagination.pageNumber + 1
    : undefined
}
