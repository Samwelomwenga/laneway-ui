import type { MutationObserverOptions, QueryClient } from "@tanstack/react-query"
import type { AddedWorkspaceMember, WorkspaceRole } from "@/types/api/membership"
import type { AddResult, AddTarget, WorkspaceMemberPages, WorkspaceMemberWrite } from "@/types/people"
import { infiniteQueryOptions, skipToken, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { dropWorkspaceAbilities, invalidateWorkspaceAbilities } from "@/hooks/use-abilities"
import { profileQueries } from "@/hooks/use-profile"
import { ApiError } from "@/lib/api/errors"
import { fullName } from "@/lib/api/profile"
import { addWorkspaceMember, listWorkspaceMembers, removeWorkspaceMember, updateWorkspaceMember } from "@/lib/api/workspace-members"
import { toastWriteFailure } from "@/lib/board/board-writes"
import { addFailure } from "@/lib/people/add-failure"
import { toWorkspaceMembers, withoutWorkspaceMember, withWorkspaceRole } from "@/lib/people/workspace-members"
import { boardMemberKeys, inviteKeys, workspaceKeys, workspaceMemberKeys } from "@/lib/queries/keys"
import { FIRST_PAGE, nextPageNumber } from "@/lib/queries/paging"
import { runScopedAsync } from "@/lib/queries/scoped-mutation"

type MemberRef = { memberId: string, fullName: string }

type RoleChange = MemberRef & { role: WorkspaceRole }

type NewMember = { target: AddTarget, role: WorkspaceRole }

type Snapshot = { previous: WorkspaceMemberPages | undefined }

export const workspaceMemberQueries = {
  list: (workspaceId: string) => infiniteQueryOptions({
    queryKey: workspaceMemberKeys.infinite({ workspaceId }),
    queryFn: async ({ pageParam, signal }) => listWorkspaceMembers(workspaceId, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: nextPageNumber,
  }),
}

export function useWorkspaceMembers(workspaceId: string | undefined) {
  const options = workspaceMemberQueries.list(workspaceId ?? "")
  return useInfiniteQuery({
    ...options,
    queryFn: workspaceId === undefined
      ? skipToken
      : options.queryFn,
    select: toWorkspaceMembers,
  })
}

/** laneway-api's reasons when a write would leave the workspace, or a board in it, with no admin or no member. */
function refusalMessages(error: unknown): string[] {
  if (!(error instanceof ApiError) || error.status !== 409)
    return []
  return error.errors.length > 0
    ? error.errors.map(field => field.message)
    : [error.message]
}

async function memberWrite(write: Promise<unknown>): WorkspaceMemberWrite {
  try {
    await write
    return { status: "saved" }
  }
  catch (error) {
    const messages = refusalMessages(error)
    return messages.length === 0
      ? { status: "failed" }
      : { status: "refused", messages }
  }
}

function failMemberWrite(error: Error, fallback: string): void {
  if (refusalMessages(error).length === 0)
    toastWriteFailure(error, fallback, [403])
}

function useMemberCache(workspaceId: string) {
  const queryClient = useQueryClient()
  const queryKey = workspaceMemberQueries.list(workspaceId).queryKey
  return {
    queryClient,
    patch: async (change: (members: WorkspaceMemberPages) => WorkspaceMemberPages): Promise<Snapshot> => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData(queryKey)
      queryClient.setQueryData(queryKey, members => members && change(members))
      return { previous }
    },
    restore: (snapshot: Snapshot | undefined) => {
      if (snapshot?.previous !== undefined)
        queryClient.setQueryData(queryKey, snapshot.previous)
      void queryClient.invalidateQueries({ queryKey })
    },
    refetch: () => {
      void queryClient.invalidateQueries({ queryKey })
    },
  }
}

function isViewer(queryClient: QueryClient, userId: string): boolean {
  return queryClient.getQueryData(profileQueries.me().queryKey)?.id === userId
}

async function runForMember<TVariables extends { memberId: string }>(
  queryClient: QueryClient,
  options: MutationObserverOptions<unknown, Error, TVariables, Snapshot>,
  variables: TVariables,
): WorkspaceMemberWrite {
  return memberWrite(runScopedAsync(queryClient, `workspaceMember:${variables.memberId}`, options, variables))
}

export function useChangeWorkspaceRole(workspaceId: string) {
  const { queryClient, patch, restore } = useMemberCache(workspaceId)
  return async (change: RoleChange) => runForMember(queryClient, {
    mutationFn: async ({ memberId, role }: RoleChange) => updateWorkspaceMember(workspaceId, memberId, role),
    meta: {
      lostChange: ({ fullName, role }: RoleChange) => `Make ${fullName} a workspace ${role.toLowerCase()}`,
    },
    onMutate: async ({ memberId, role }) => patch(members => withWorkspaceRole(members, memberId, role)),
    onSuccess: (_member, { memberId }) => {
      if (isViewer(queryClient, memberId))
        invalidateWorkspaceAbilities(queryClient, workspaceId)
    },
    onError: (error, { fullName }, snapshot) => {
      restore(snapshot)
      failMemberWrite(error, `Couldn't change ${fullName}'s role.`)
    },
  }, change)
}

export function useRemoveWorkspaceMember(workspaceId: string) {
  const { queryClient, patch, restore, refetch } = useMemberCache(workspaceId)
  return async (member: MemberRef) => runForMember(queryClient, {
    mutationFn: async ({ memberId }: MemberRef) => removeWorkspaceMember(workspaceId, memberId),
    meta: {
      lostChange: ({ fullName }: MemberRef) => `Remove ${fullName} from the workspace`,
    },
    onMutate: async ({ memberId }) => patch(members => withoutWorkspaceMember(members, memberId)),
    onSuccess: () => {
      refetch()
      void queryClient.invalidateQueries({ queryKey: boardMemberKeys.root })
    },
    onError: (error, { fullName }, snapshot) => {
      restore(snapshot)
      failMemberWrite(error, `Couldn't remove ${fullName}.`)
    },
  }, member)
}

export function useLeaveWorkspace(workspaceId: string) {
  const { queryClient, refetch } = useMemberCache(workspaceId)
  const router = useRouter()
  return async (viewerId: string) => runForMember(queryClient, {
    mutationFn: async ({ memberId }: { memberId: string }) => removeWorkspaceMember(workspaceId, memberId),
    meta: {
      lostChange: () => "Leave the workspace",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: workspaceKeys.root })
      router.replace("/")
      dropWorkspaceAbilities(queryClient, workspaceId)
    },
    onError: (error) => {
      refetch()
      failMemberWrite(error, "Couldn't leave the workspace.")
    },
  }, { memberId: viewerId })
}

function addedResult(added: AddedWorkspaceMember): AddResult {
  return added.status === "Active"
    ? {
        status: "joined",
        fullName: fullName(added.user),
        guest: false,
      }
    : { status: "invited", email: added.email }
}

export function useAddWorkspaceMember(workspaceId: string) {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: async ({ target, role }: NewMember) => addWorkspaceMember(workspaceId, { ...target, role }),
    meta: {
      lostChange: () => "Add someone to the workspace",
    },
    onSuccess: (added) => {
      void queryClient.invalidateQueries({
        queryKey: added.status === "Active"
          ? workspaceMemberKeys.infinite({ workspaceId })
          : inviteKeys.infinite({ workspaceId }),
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
