"use client"

import type { AppAbility } from "@/lib/abilities"
import type { WorkspaceRole } from "@/types/api/membership"
import type { Adding, WorkspaceMember, WorkspaceMemberEdits } from "@/types/people"
import type { GeneralFieldErrors } from "@/types/workspace"
import { useQuery } from "@tanstack/react-query"
import { redirect, useParams } from "next/navigation"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { ActivityFeed } from "@/components/conversation/activity-feed"
import { AddForm } from "@/components/members/add-form"
import { InviteRows } from "@/components/members/invite-list"
import { DeleteWorkspace } from "@/components/workspace-settings/delete-workspace"
import { GeneralForm } from "@/components/workspace-settings/general-form"
import { LeaveWorkspace } from "@/components/workspace-settings/leave-workspace"
import { WorkspaceMemberList } from "@/components/workspace-settings/member-list"
import { GeneralDetails, SectionHeading } from "@/components/workspace-settings/sections"
import { useWorkspaceAbility } from "@/hooks/use-abilities"
import { toConversationState, useWorkspaceActivity } from "@/hooks/use-activity"
import { useBoards } from "@/hooks/use-boards"
import { useInvites, useRevokeInvite } from "@/hooks/use-invites"
import { useMediaQuery } from "@/hooks/use-media-query"
import { profileQueries, useTimeZone } from "@/hooks/use-profile"
import { useAddWorkspaceMember, useChangeWorkspaceRole, useLeaveWorkspace, useRemoveWorkspaceMember, useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useDeleteWorkspace, useUpdateWorkspace, useWorkspace } from "@/hooks/use-workspaces"
import { ApiError } from "@/lib/api/errors"
import { writeFailureMessage } from "@/lib/board/board-writes"
import { WORKSPACE_ROLE_ITEMS } from "@/lib/members"
import { showsLeaveInNav, workspaceMemberSubject } from "@/lib/people/workspace-members"
import { boardHref, workspaceSettingsHref } from "@/lib/routes"

const DESKTOP = "(min-width: 64rem)"

function Loading() {
  return <p role="status" className="text-body text-muted-foreground">Loading…</p>
}

function useViewerId() {
  return useQuery(profileQueries.me()).data?.id
}

export function RedirectDesktopToGeneral() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  if (useMediaQuery(DESKTOP)) {
    redirect(workspaceSettingsHref(workspaceId, "general"))
  }
  return null
}

function generalFailure(error: Error | null): { fieldErrors?: GeneralFieldErrors, error?: string } {
  if (error === null)
    return {}
  if (error instanceof ApiError && error.status === 400) {
    const fieldErrors: GeneralFieldErrors = {}
    for (const { field, message } of error.errors) {
      if (field === "name" || field === "description")
        fieldErrors[field] ??= message
    }
    if (Object.keys(fieldErrors).length > 0)
      return { fieldErrors }
  }
  return {
    error: writeFailureMessage(error, "Couldn't save the workspace.", [400, 403, 409]),
  }
}

export function GeneralPane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const workspace = useWorkspace(workspaceId)
  const { ability } = useWorkspaceAbility(workspaceId)
  const save = useUpdateWorkspace(workspaceId)
  const data = workspace.data !== undefined && "visibility" in workspace.data
    ? workspace.data
    : undefined
  return (
    <>
      <SectionHeading title="General" description="The name, description, and who can find this workspace." />
      {workspace.isPending && <Loading />}
      <ApiErrorNotice state={workspace.error} onRetry={() => void workspace.refetch()} />
      {data !== undefined && (ability?.can("update", "Workspace")
        ? (
            <GeneralForm
              workspace={{ name: data.name, description: data.description, visibility: data.visibility }}
              onSave={async change => save.mutateAsync(change).then(() => "saved" as const, () => "failed" as const)}
              saving={save.isPending}
              {...generalFailure(save.error)}
            />
          )
        : <GeneralDetails name={data.name} description={data.description} visibility={data.visibility} />)}
    </>
  )
}

function useMemberWrites(workspaceId: string) {
  const add = useAddWorkspaceMember(workspaceId)
  const changeRole = useChangeWorkspaceRole(workspaceId)
  const remove = useRemoveWorkspaceMember(workspaceId)
  const leave = useLeaveWorkspace(workspaceId)

  return (ability: AppAbility, viewerId: string | undefined, members: readonly WorkspaceMember[]) => {
    const ref = ({ id, fullName }: WorkspaceMember) => ({ memberId: id, fullName })
    const removesOthers = members.some(member => member.id !== viewerId && ability.can("delete", workspaceMemberSubject(member.id)))
    const adding: Adding<WorkspaceRole> | undefined = ability.can("create", "WorkspaceMember")
      ? {
          place: "workspace",
          roles: WORKSPACE_ROLE_ITEMS,
          defaultRole: "Normal",
          onAdd: async (target, role) => add({ target, role }),
        }
      : undefined
    const edits: WorkspaceMemberEdits = {
      ...(ability.can("update", "WorkspaceMember") && {
        onChangeRole: async (member: WorkspaceMember, role: WorkspaceRole) => changeRole({
          ...ref(member),
          role,
        }),
      }),
      ...(removesOthers && {
        onRemove: async (member: WorkspaceMember) => remove(ref(member)),
      }),
      ...(viewerId !== undefined && ability.can("delete", workspaceMemberSubject(viewerId)) && {
        onLeave: async () => leave(viewerId),
      }),
    }
    return { adding, edits }
  }
}

export function MembersPane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { ability } = useWorkspaceAbility(workspaceId)
  const members = useWorkspaceMembers(workspaceId)
  const viewerId = useViewerId()
  const writesFor = useMemberWrites(workspaceId)
  const writes = ability && writesFor(ability, viewerId, members.data?.members ?? [])
  return (
    <>
      <SectionHeading title="Members" description="Members see every board that isn't Private. Admins change the workspace and its members." />
      {writes?.adding && (
        <div className="mb-6">
          <AddForm {...writes.adding} />
        </div>
      )}
      {members.isPending && <Loading />}
      {members.data && (
        <WorkspaceMemberList
          {...writes?.edits}
          members={members.data.members}
          viewerId={viewerId}
          allMembersLoaded={!members.hasNextPage}
          hasNextPage={members.hasNextPage}
          isFetchingNextPage={members.isFetchingNextPage}
          onLoadMore={() => void members.fetchNextPage()}
        />
      )}
    </>
  )
}

export function InvitesPane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { ability } = useWorkspaceAbility(workspaceId)
  const mayRead = ability?.can("read", "Invite") ?? false
  const invites = useInvites({ workspaceId }, mayRead)
  const revoke = useRevokeInvite({ workspaceId })
  const denial = ability !== undefined && !mayRead
    ? ability.relevantRuleFor("read", "Invite")?.reason
    : undefined
  return (
    <>
      <SectionHeading title="Invites" description="Addresses we emailed an invite to. Each invite ends after 30 days." />
      {denial !== undefined && <p className="text-body text-muted-foreground">{denial}</p>}
      {mayRead && invites.isPending && <Loading />}
      <ApiErrorNotice state={invites.error} onRetry={() => void invites.refetch()} />
      {invites.data?.length === 0 && <p className="text-body text-muted-foreground">No invites waiting.</p>}
      {invites.data !== undefined && invites.data.length > 0 && (
        <div className="flex flex-col gap-3">
          <InviteRows
            label="Workspace invites"
            invites={invites.data}
            hasNextPage={invites.hasNextPage}
            isFetchingNextPage={invites.isFetchingNextPage}
            onLoadMore={() => void invites.fetchNextPage()}
            onRevoke={ability?.can("delete", "Invite")
              ? ({ id }) => revoke({ inviteId: id })
              : undefined}
          />
        </div>
      )}
    </>
  )
}

/** `DELETE /workspaces/{id}` counts the boards in its `notEmpty` field error, which says more than the envelope's message. */
function deleteFailure(error: Error | null): string | undefined {
  if (error === null)
    return undefined
  const notEmpty = error instanceof ApiError
    ? error.errors.find(entry => entry.code === "notEmpty")
    : undefined
  return notEmpty?.message ?? writeFailureMessage(error, "Couldn't delete the workspace.", [403, 409])
}

export function DeletePane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const workspace = useWorkspace(workspaceId)
  const { ability } = useWorkspaceAbility(workspaceId)
  const mayDelete = ability?.can("delete", "Workspace") ?? false
  const boards = useBoards(mayDelete
    ? { workspaceId, archived: "Include" }
    : undefined)
  const remove = useDeleteWorkspace(workspaceId)
  const name = workspace.data?.name
  return (
    <>
      <SectionHeading title="Delete workspace" description="A workspace can go once it holds no boards, archived ones included." />
      <ApiErrorNotice state={boards.error} onRetry={() => void boards.refetch()} />
      {mayDelete && name !== undefined && (
        <DeleteWorkspace
          name={name}
          boards={boards.data?.boards.map(board => ({
            id: board.id,
            name: board.name,
            href: boardHref(workspaceId, board.id),
            isArchived: board.isArchived,
          })) ?? "loading"}
          hasNextPage={boards.hasNextPage}
          isFetchingNextPage={boards.isFetchingNextPage}
          onLoadMore={() => void boards.fetchNextPage()}
          onDelete={() => remove.mutate({ name }, {
            onError: (error) => {
              if (error instanceof ApiError && error.hasCode("notEmpty"))
                void boards.refetch()
            },
          })}
          deleting={remove.isPending || remove.isSuccess}
          error={deleteFailure(remove.error)}
        />
      )}
    </>
  )
}

const WORKSPACE_FEED = { list: "Workspace activity", empty: "Nothing has happened in this workspace yet." }

function WorkspaceActivity({ workspaceId }: Readonly<{ workspaceId: string }>) {
  const activity = useWorkspaceActivity(workspaceId)
  const timeZone = useTimeZone()
  return (
    <ActivityFeed
      state={toConversationState(activity)}
      copy={WORKSPACE_FEED}
      timeZone={timeZone}
      now={new Date(activity.dataUpdatedAt)}
    />
  )
}

export function ActivityPane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { ability } = useWorkspaceAbility(workspaceId)
  const mayRead = ability?.can("read", "Activity") ?? false
  const denial = ability?.relevantRuleFor("read", "Activity")?.reason
  return (
    <>
      <SectionHeading title="Activity" description="Everything that happened in this workspace and the boards you can see." />
      {ability === undefined && <Loading />}
      {ability !== undefined && !mayRead && denial !== undefined && (
        <p className="text-body text-muted-foreground">{denial}</p>
      )}
      {mayRead && <WorkspaceActivity workspaceId={workspaceId} />}
    </>
  )
}

export function LeavePane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { ability, role } = useWorkspaceAbility(workspaceId)
  const viewerId = useViewerId()
  const leave = useLeaveWorkspace(workspaceId)
  const showLeave = ability !== undefined && role !== undefined && viewerId !== undefined && showsLeaveInNav(ability, role, viewerId)
  return (
    <>
      <SectionHeading title="Leave workspace" description="Leaving takes you off every board in this workspace too. An admin has to add you again to bring you back." />
      {showLeave && <LeaveWorkspace onLeave={async () => leave(viewerId)} />}
    </>
  )
}
