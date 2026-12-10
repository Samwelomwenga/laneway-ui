import type { QueryClient } from "@tanstack/react-query"
import type { BoardRole } from "@/lib/members"
import type { MemberPages, MembersSnapshot } from "@/types/board"
import { infiniteQueryOptions, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { invalidateWorkspaceBoards } from "@/hooks/use-boards"
import { profileQueries } from "@/hooks/use-profile"
import { listBoardMembers, removeBoardMember, updateBoardMember } from "@/lib/api/board-members"
import { ApiError } from "@/lib/api/errors"
import { toBoardMembers, toWireRole, withMemberRole, withoutMember } from "@/lib/board/board-members"
import { refetchBoard, toastWriteFailure } from "@/lib/board/board-writes"
import { ROLES } from "@/lib/members"
import { boardMemberKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { workspaceHref } from "@/lib/routes"

type MemberRef = { memberId: string, fullName: string }

type RoleChange = MemberRef & { role: BoardRole }

const LAST_ADMIN = "lastAdmin"

export const boardMemberQueries = {
  listByBoard: (boardId: string) => infiniteQueryOptions({
    queryKey: boardMemberKeys.infinite({ boardId }),
    queryFn: async ({ pageParam, signal }) => listBoardMembers(boardId, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

export function useBoardMembers(boardId: string) {
  return useInfiniteQuery({
    ...boardMemberQueries.listByBoard(boardId),
    select: toBoardMembers,
  })
}

/** laneway-api's message when a write would leave the board with no admin. */
export function lastAdminRefusal(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || error.status !== 409)
    return undefined
  return error.errors.find(field => field.code === LAST_ADMIN)?.message
}

async function patchMembers(queryClient: QueryClient, boardId: string, patch: (members: MemberPages) => MemberPages): Promise<MembersSnapshot> {
  const queryKey = boardMemberQueries.listByBoard(boardId).queryKey
  await queryClient.cancelQueries({ queryKey })
  const previous = queryClient.getQueryData(queryKey)
  queryClient.setQueryData(queryKey, members => members && patch(members))
  return { previous }
}

function restoreMembers(queryClient: QueryClient, boardId: string, snapshot: MembersSnapshot | undefined): void {
  const queryKey = boardMemberQueries.listByBoard(boardId).queryKey
  if (snapshot?.previous !== undefined)
    queryClient.setQueryData(queryKey, snapshot.previous)
  void queryClient.invalidateQueries({ queryKey })
  refetchBoard(queryClient, boardId)
}

function failMemberWrite(error: Error, fallback: string): void {
  if (lastAdminRefusal(error) === undefined)
    toastWriteFailure(error, fallback)
}

function isViewer(queryClient: QueryClient, userId: string): boolean {
  return queryClient.getQueryData(profileQueries.me().queryKey)?.id === userId
}

export function useChangeMemberRole(boardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ memberId, role }: RoleChange) => updateBoardMember(boardId, memberId, toWireRole(role)),
    meta: {
      lostChange: ({ fullName, role }: RoleChange) => `Make ${fullName} ${ROLES[role].phrase}`,
    },
    onMutate: async ({ memberId, role }) => patchMembers(queryClient, boardId, members => withMemberRole(members, memberId, toWireRole(role))),
    onSuccess: (_member, { memberId }) => {
      if (isViewer(queryClient, memberId))
        refetchBoard(queryClient, boardId)
    },
    onError: (error, { fullName }, snapshot) => {
      restoreMembers(queryClient, boardId, snapshot)
      failMemberWrite(error, `Couldn't change ${fullName}'s role.`)
    },
  })
}

export function useRemoveBoardMember(boardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ memberId }: MemberRef) => removeBoardMember(boardId, memberId),
    meta: {
      lostChange: ({ fullName }: MemberRef) => `Remove ${fullName} from the board`,
    },
    onMutate: async ({ memberId }) => patchMembers(queryClient, boardId, members => withoutMember(members, memberId)),
    onError: (error, { fullName }, snapshot) => {
      restoreMembers(queryClient, boardId, snapshot)
      failMemberWrite(error, `Couldn't remove ${fullName}.`)
    },
  })
}

export function useLeaveBoard(workspaceId: string, boardId: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: async (viewerId: string) => removeBoardMember(boardId, viewerId),
    meta: {
      lostChange: () => "Leave the board",
    },
    onSuccess: () => {
      void invalidateWorkspaceBoards(queryClient, workspaceId)
      router.replace(workspaceHref(workspaceId))
    },
    onError: (error) => {
      restoreMembers(queryClient, boardId, undefined)
      failMemberWrite(error, "Couldn't leave the board.")
    },
  })
}
