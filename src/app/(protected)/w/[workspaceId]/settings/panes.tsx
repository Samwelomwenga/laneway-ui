"use client"

import type { AppAbility } from "@/lib/abilities"
import type { WorkspaceRole } from "@/types/api/membership"
import type { Adding, WorkspaceMember, WorkspaceMemberEdits } from "@/types/people"
import { useQuery } from "@tanstack/react-query"
import { redirect, useParams } from "next/navigation"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { ActivityFeed } from "@/components/conversation/activity-feed"
import { AddForm } from "@/components/members/add-form"
import { InviteRows } from "@/components/members/invite-list"
import { LeaveWorkspace } from "@/components/workspace-settings/leave-workspace"
import { WorkspaceMemberList } from "@/components/workspace-settings/member-list"
import { GeneralDetails, SectionHeading } from "@/components/workspace-settings/sections"
import { useWorkspaceAbility } from "@/hooks/use-abilities"
import { toConversationState, useWorkspaceActivity } from "@/hooks/use-activity"
import { useInvites, useRevokeInvite } from "@/hooks/use-invites"
import { useMediaQuery } from "@/hooks/use-media-query"
import { profileQueries, useTimeZone } from "@/hooks/use-profile"
import { useAddWorkspaceMember, useChangeWorkspaceRole, useLeaveWorkspace, useRemoveWorkspaceMember, useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useWorkspace } from "@/hooks/use-workspaces"
import { WORKSPACE_ROLE_ITEMS } from "@/lib/members"
import { showsLeaveInNav, workspaceMemberSubject } from "@/lib/people/workspace-members"
import { workspaceSettingsHref } from "@/lib/routes"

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

export function GeneralPane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const workspace = useWorkspace(workspaceId)
  return (
    <>
      <SectionHeading title="General" description="The name, description, and who can find this workspace." />
      {workspace.isPending && <Loading />}
      <ApiErrorNotice state={workspace.error} onRetry={() => void workspace.refetch()} />
      {workspace.data !== undefined && "visibility" in workspace.data && (
        <GeneralDetails name={workspace.data.name} description={workspace.data.description} visibility={workspace.data.visibility} />
      )}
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
