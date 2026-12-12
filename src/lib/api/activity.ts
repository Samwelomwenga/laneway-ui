import type { ActivityEntry, ActivityFilters, ActivityPage } from "@/types/api/activity"
import type { PagedResponse } from "@/types/api/paging"
import { apiClient } from "@/lib/api/client"

const ACTIVITY_PAGE_SIZE = 20

export async function listActivity(filters: ActivityFilters, { pageNumber, before }: ActivityPage, signal?: AbortSignal): Promise<PagedResponse<ActivityEntry>> {
  return apiClient.getPage("/activity", {
    params: {
      ...filters,
      pageNumber,
      pageSize: ACTIVITY_PAGE_SIZE,
      before,
    },
    signal,
  })
}
