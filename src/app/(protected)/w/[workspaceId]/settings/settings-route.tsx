"use client"

import { useQuery } from "@tanstack/react-query"
import { useParams } from "next/navigation"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { NotAWorkspaceMember } from "@/components/workspace-settings/sections"
import { WorkspaceSettingsFrame, WorkspaceSettingsHeader } from "@/components/workspace-settings/settings-frame"
import { useWorkspaceAbility } from "@/hooks/use-abilities"
import { profileQueries } from "@/hooks/use-profile"
import { useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useWorkspace } from "@/hooks/use-workspaces"
import { isMissingOrHidden } from "@/lib/api/errors"
import { showsLeaveInNav } from "@/lib/people/workspace-members"

export function SettingsLoading() {
  return <p role="status" className="px-list-gap py-3 text-body text-muted-foreground">Loading…</p>
}

export function WorkspaceSettingsRoute({ children }: Readonly<{ children: React.ReactNode }>) {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const workspace = useWorkspace(workspaceId)
  const { ability, role, error, refetch } = useWorkspaceAbility(workspaceId)
  const profile = useQuery(profileQueries.me())
  const mayRead = ability?.can("read", "WorkspaceMember") ?? false
  const members = useWorkspaceMembers(mayRead ? workspaceId : undefined)

  if (isMissingOrHidden(error) || (ability !== undefined && !mayRead)) {
    return (
      <>
        <header className="flex items-center px-list-gap py-3">
          <SidebarTrigger label="Workspace and boards" />
        </header>
        <NotAWorkspaceMember />
      </>
    )
  }

  const viewerId = profile.data?.id
  const showLeave = ability !== undefined && role !== undefined && viewerId !== undefined && showsLeaveInNav(ability, role, viewerId)

  return (
    <>
      <WorkspaceSettingsHeader workspaceId={workspaceId} name={workspace.data?.name} />
      <div className="flex-1 overflow-y-auto">
        <ApiErrorNotice
          state={error ?? members.error}
          onRetry={() => void (error
            ? refetch()
            : members.refetch())}
          className="mx-list-gap"
        />
        {ability === undefined && error === null && <SettingsLoading />}
        {ability !== undefined && !members.isError && (
          <WorkspaceSettingsFrame
            workspaceId={workspaceId}
            memberCount={members.data?.totalCount}
            sections={[
              "general",
              "members",
              ...(ability.can("read", "Invite")
                ? ["invites" as const]
                : []),
              ...(ability.can("read", "Activity")
                ? ["activity" as const]
                : []),
              ...(showLeave
                ? ["leave" as const]
                : []),
              ...(ability.can("delete", "Workspace")
                ? ["delete" as const]
                : []),
            ]}
          >
            {children}
          </WorkspaceSettingsFrame>
        )}
      </div>
    </>
  )
}
