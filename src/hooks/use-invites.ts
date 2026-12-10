import type { InfiniteData } from "@tanstack/react-query"
import type { BoardInvite, WorkspaceInvite } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import type { Invite } from "@/types/people"
import { infiniteQueryOptions, skipToken, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { listBoardInvites, revokeBoardInvite } from "@/lib/api/board-members"
import { ApiError } from "@/lib/api/errors"
import { unsubscribeInvites } from "@/lib/api/invites"
import { fullName } from "@/lib/api/profile"
import { listWorkspaceInvites, revokeWorkspaceInvite } from "@/lib/api/workspace-members"
import { toastWriteFailure } from "@/lib/board/board-writes"
import { inviteKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { runScoped } from "@/lib/queries/scoped-mutation"

type WireInvite = BoardInvite | WorkspaceInvite

type InvitePages = InfiniteData<PagedResponse<WireInvite>>

type InviteRef = { inviteId: string }

type InviteTarget = { boardId: string } | { workspaceId: string }

function inviteQuery(target: InviteTarget) {
  return infiniteQueryOptions({
    queryKey: inviteKeys.infinite(target),
    queryFn: async ({ pageParam, signal }): Promise<PagedResponse<WireInvite>> => "boardId" in target
      ? listBoardInvites(target.boardId, pageParam, signal)
      : listWorkspaceInvites(target.workspaceId, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  })
}

async function revoke(target: InviteTarget, inviteId: string): Promise<void> {
  try {
    await ("boardId" in target
      ? revokeBoardInvite(target.boardId, inviteId)
      : revokeWorkspaceInvite(target.workspaceId, inviteId))
  }
  catch (error) {
    if (!(error instanceof ApiError && error.status === 404))
      throw error
  }
}

function toInvites({ pages }: InvitePages): Invite[] {
  return pages.flatMap(page => page.data.map(invite => ({
    id: invite.id,
    email: invite.email,
    roleName: invite.role,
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

export function useInvites(target: InviteTarget, mayRead: boolean) {
  const options = inviteQuery(target)
  return useInfiniteQuery({
    ...options,
    queryFn: mayRead
      ? options.queryFn
      : skipToken,
    select: toInvites,
  })
}

export function useRevokeInvite(target: InviteTarget) {
  const queryClient = useQueryClient()
  const queryKey = inviteQuery(target).queryKey
  return (variables: InviteRef) => {
    runScoped<void, InviteRef, { previous: InvitePages | undefined }>(queryClient, `invite:${variables.inviteId}`, {
      mutationFn: async ({ inviteId }) => revoke(target, inviteId),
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
