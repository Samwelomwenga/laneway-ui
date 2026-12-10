import type { QueryClient } from "@tanstack/react-query"
import type { BoardRole } from "@/lib/members"
import type { AddedBoardMember } from "@/types/api/membership"
import type { MemberPages, MembersSnapshot } from "@/types/board"
import type { AddResult, AddTarget } from "@/types/people"
import { infiniteQueryOptions, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { invalidateBoardAbilities } from "@/hooks/use-abilities"
import { invalidateWorkspaceBoards } from "@/hooks/use-boards"
import { profileQueries } from "@/hooks/use-profile"
import { addBoardMember, listBoardMembers, removeBoardMember, updateBoardMember } from "@/lib/api/board-members"
import { ApiError } from "@/lib/api/errors"
import { fullName } from "@/lib/api/profile"
import { toBoardMembers, toWireRole, withMemberRole, withoutMember } from "@/lib/board/board-members"
import { refetchBoard, toastWriteFailure } from "@/lib/board/board-writes"
import { ROLES } from "@/lib/members"
import { boardMemberKeys, inviteKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { workspaceHref } from "@/lib/routes"

type MemberRef = { memberId: string, fullName: string }

type RoleChange = MemberRef & { role: BoardRole }

type NewMember = { target: AddTarget, role: BoardRole }

const LAST_ADMIN = "lastAdmin"

const FIELD_CODES = new Set(["required", "mutuallyExclusive", "notFound"])

const boardMemberQueries = {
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
      if (isViewer(queryClient, memberId)) {
        refetchBoard(queryClient, boardId)
        invalidateBoardAbilities(queryClient, boardId)
      }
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
      invalidateBoardAbilities(queryClient, boardId)
      router.replace(workspaceHref(workspaceId))
    },
    onError: (error) => {
      restoreMembers(queryClient, boardId, undefined)
      failMemberWrite(error, "Couldn't leave the board.")
    },
  })
}

function addedResult(added: AddedBoardMember): AddResult {
  return added.status === "Active"
    ? {
        status: "joined",
        fullName: fullName(added.user),
        guest: added.isGuest,
      }
    : { status: "invited", email: added.email }
}

function addFailure(error: unknown): AddResult {
  if (!(error instanceof ApiError))
    return { status: "failed" }
  const [first] = error.errors
  const message = first?.message ?? error.message
  if (error.status === 400 && first !== undefined && FIELD_CODES.has(first.code))
    return { status: "invalid", message }
  return [403, 409, 429].includes(error.status)
    ? { status: "refused", message }
    : { status: "failed" }
}

export function useAddBoardMember(boardId: string) {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: async ({ target, role }: NewMember) => addBoardMember(boardId, {
      ...target,
      role: toWireRole(role),
    }),
    meta: {
      lostChange: () => "Add someone to the board",
    },
    onSuccess: (added) => {
      void queryClient.invalidateQueries({
        queryKey: added.status === "Active"
          ? boardMemberKeys.infinite({ boardId })
          : inviteKeys.infinite({ boardId }),
      })
    },
  })
  return async (member: NewMember): Promise<AddResult> => {
    try {
      return addedResult(await add.mutateAsync(member))
    }
    catch (error) {
      return addFailure(error)
    }
  }
}

export function useJoinBoard(boardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => addBoardMember(boardId, { userId, role: "Normal" }),
    meta: {
      lostChange: () => "Join the board",
      successToast: "You joined the board.",
    },
    onSuccess: () => {
      invalidateBoardAbilities(queryClient, boardId)
      void queryClient.invalidateQueries({
        queryKey: boardMemberKeys.infinite({ boardId }),
      })
      refetchBoard(queryClient, boardId)
    },
    onError: (error) => {
      toastWriteFailure(error, "Couldn't join the board.", [400, 403, 409, 429])
    },
  })
}
