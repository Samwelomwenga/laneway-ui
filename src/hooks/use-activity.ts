import type { ActivityEntry, ActivityFilters, ActivityPage, ActivityType } from "@/types/api/activity"
import type { PagedResponse } from "@/types/api/paging"
import type { ActivityPages, ConversationView } from "@/types/conversation"
import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query"
import { boardMemberQueries } from "@/hooks/use-board-members"
import { toConversation } from "@/lib/activity/conversation"
import { listActivity } from "@/lib/api/activity"
import { activityKeys } from "@/lib/queries/keys"
import { FIRST_PAGE } from "@/lib/queries/paging"

const FIRST: ActivityPage = { pageNumber: FIRST_PAGE }

function nextActivityPage(lastPage: PagedResponse<ActivityEntry>, allPages: PagedResponse<ActivityEntry>[]): ActivityPage | undefined {
  if (!lastPage.pagination.hasNextPage)
    return undefined
  return {
    pageNumber: lastPage.pagination.pageNumber + 1,
    before: allPages[0]?.data[0]?.createdAt,
  }
}

function activityQuery(filters: ActivityFilters) {
  return infiniteQueryOptions({
    queryKey: activityKeys.infinite(filters),
    queryFn: async ({ pageParam, signal }) => listActivity(filters, pageParam, signal),
    initialPageParam: FIRST,
    getNextPageParam: nextActivityPage,
    staleTime: 0,
  })
}

const activityQueries = {
  forCard: (cardId: string, type?: ActivityType) => activityQuery(type === undefined
    ? { cardId }
    : { cardId, type }),
}

export function useCardConversation(boardId: string, cardId: string, view: ConversationView) {
  const members = useInfiniteQuery({
    ...boardMemberQueries.listByBoard(boardId),
    select: ({ pages }) => pages.flatMap(page => page.data),
  }).data
  return useInfiniteQuery({
    ...activityQueries.forCard(cardId, view === "comments"
      ? "Comment"
      : undefined),
    select: (pages: ActivityPages) => toConversation(pages, members ?? []),
  })
}
