import type { UseInfiniteQueryResult } from "@tanstack/react-query"
import type { ActivityEntry, ActivityFilters, ActivityPage, ActivityType } from "@/types/api/activity"
import type { PagedResponse } from "@/types/api/paging"
import type { ActivityPages, ConversationEntry, ConversationState, ConversationView } from "@/types/conversation"
import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query"
import { useBoardAbility } from "@/hooks/use-abilities"
import { boardMemberQueries } from "@/hooks/use-board-members"
import { workspaceMemberQueries } from "@/hooks/use-workspace-members"
import { toConversation, toFeed } from "@/lib/activity/conversation"
import { listActivity } from "@/lib/api/activity"
import { SessionEndedError } from "@/lib/api/errors"
import { activityKeys } from "@/lib/queries/keys"
import { FIRST_PAGE } from "@/lib/queries/paging"

const FIRST: ActivityPage = { pageNumber: FIRST_PAGE }

function newestOnFirstPage(allPages: PagedResponse<ActivityEntry>[]): string | undefined {
  return allPages[0]?.data[0]?.createdAt
}

function nextActivityPage(lastPage: PagedResponse<ActivityEntry>, allPages: PagedResponse<ActivityEntry>[]): ActivityPage | undefined {
  if (!lastPage.pagination.hasNextPage)
    return undefined
  return {
    pageNumber: lastPage.pagination.pageNumber + 1,
    before: newestOnFirstPage(allPages),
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

function typeFilter(view: ConversationView): { type?: ActivityType } {
  return view === "comments"
    ? { type: "Comment" }
    : {}
}

const activityQueries = {
  forCard: (cardId: string, view: ConversationView) => activityQuery({
    cardId,
    ...typeFilter(view),
  }),
  forBoard: (boardId: string, view: ConversationView) => activityQuery({
    boardId,
    ...typeFilter(view),
  }),
  forWorkspace: (workspaceId: string) => activityQuery({ workspaceId }),
}

function useMemberList(boardId: string) {
  return useInfiniteQuery({
    ...boardMemberQueries.listByBoard(boardId),
    select: ({ pages }) => pages.flatMap(page => page.data),
  }).data ?? []
}

export function useBoardActivity(boardId: string, view: ConversationView) {
  const members = useMemberList(boardId)
  return useInfiniteQuery({
    ...activityQueries.forBoard(boardId, view),
    select: (pages: ActivityPages) => toFeed(pages, members, "board"),
  })
}

export function useWorkspaceActivity(workspaceId: string) {
  const members = useInfiniteQuery({
    ...workspaceMemberQueries.list(workspaceId),
    select: ({ pages }) => pages.flatMap(page => page.data),
  }).data ?? []
  return useInfiniteQuery({
    ...activityQueries.forWorkspace(workspaceId),
    select: (pages: ActivityPages) => toFeed(pages, members, "workspace"),
  })
}

/** Matches both of a card's feeds, Comments and All, since TanStack compares key objects partially. */
export function cardFeedsKey(cardId: string) {
  return activityKeys.infinite({ cardId })
}

export function useCardConversation(boardId: string, cardId: string, view: ConversationView) {
  const members = useMemberList(boardId)
  const { ability } = useBoardAbility(boardId)
  return useInfiniteQuery({
    ...activityQueries.forCard(cardId, view),
    select: (pages: ActivityPages) => toConversation(pages, members, ability),
  })
}

type ActivityQuery = Pick<UseInfiniteQueryResult<ConversationEntry[]>, "data" | "error" | "hasNextPage" | "isFetchingNextPage" | "fetchNextPage" | "refetch">

export function toConversationState(query: ActivityQuery): ConversationState {
  if (query.data !== undefined) {
    return {
      status: "loaded",
      entries: query.data,
      ...(query.hasNextPage && {
        loadEarlier: () => void query.fetchNextPage(),
      }),
      loadingEarlier: query.isFetchingNextPage,
    }
  }
  if (query.error !== null && !(query.error instanceof SessionEndedError)) {
    return {
      status: "failed",
      retry: () => void query.refetch(),
    }
  }
  return { status: "loading" }
}
