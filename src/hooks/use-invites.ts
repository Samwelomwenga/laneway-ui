import type { InfiniteData } from "@tanstack/react-query"
import type { BoardInvite as WireBoardInvite } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import type { BoardInvite } from "@/types/people"
import { infiniteQueryOptions, skipToken, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { listBoardInvites, revokeBoardInvite } from "@/lib/api/board-members"
import { ApiError } from "@/lib/api/errors"
import { unsubscribeInvites } from "@/lib/api/invites"
import { fullName } from "@/lib/api/profile"
import { fromWireRole } from "@/lib/board/board-members"
import { toastWriteFailure } from "@/lib/board/board-writes"
import { inviteKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { runScoped } from "@/lib/queries/scoped-mutation"

type InvitePages = InfiniteData<PagedResponse<WireBoardInvite>>

type InviteRef = { inviteId: string }

const inviteQueries = {
  byBoard: (boardId: string) => infiniteQueryOptions({
    queryKey: inviteKeys.infinite({ boardId }),
    queryFn: async ({ pageParam, signal }) => listBoardInvites(boardId, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

function toBoardInvites({ pages }: InvitePages): BoardInvite[] {
  return pages.flatMap(page => page.data.map(invite => ({
    id: invite.id,
    email: invite.email,
    role: fromWireRole(invite.role),
    invitedBy: invite.invitedBy === null
      ? undefined
      : fullName(invite.invitedBy),
    expiresAt: invite.expiresAt,
  })))
}

function withoutInvite(invites: InvitePages, inviteId: string): InvitePages {
  return {
    ...invites,
    pages: invites.pages.map(page => ({
      ...page,
      data: page.data.filter(invite => invite.id !== inviteId),
    })),
  }
}

export function useBoardInvites(boardId: string, mayRead: boolean) {
  const options = inviteQueries.byBoard(boardId)
  return useInfiniteQuery({
    ...options,
    queryFn: mayRead
      ? options.queryFn
      : skipToken,
    select: toBoardInvites,
  })
}

export function useRevokeInvite(boardId: string) {
  const queryClient = useQueryClient()
  const queryKey = inviteQueries.byBoard(boardId).queryKey
  return (variables: InviteRef) => {
    runScoped<void, InviteRef, { previous: InvitePages | undefined }>(queryClient, `invite:${variables.inviteId}`, {
      mutationFn: async ({ inviteId }) => {
        try {
          await revokeBoardInvite(boardId, inviteId)
        }
        catch (error) {
          if (!(error instanceof ApiError && error.status === 404))
            throw error
        }
      },
      meta: {
        lostChange: () => "Revoke an invite",
      },
      onMutate: async ({ inviteId }) => {
        await queryClient.cancelQueries({ queryKey })
        const previous = queryClient.getQueryData(queryKey)
        queryClient.setQueryData(queryKey, invites => invites && withoutInvite(invites, inviteId))
        return { previous }
      },
      onError: (error, _variables, snapshot) => {
        if (snapshot?.previous !== undefined)
          queryClient.setQueryData(queryKey, snapshot.previous)
        void queryClient.invalidateQueries({ queryKey })
        toastWriteFailure(error, "Couldn't revoke the invite.", [403])
      },
    }, variables)
  }
}

export function useUnsubscribeInvites() {
  return useMutation({ mutationFn: unsubscribeInvites })
}
