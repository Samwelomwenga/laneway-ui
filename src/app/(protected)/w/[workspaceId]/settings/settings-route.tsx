"use client"

import { useParams } from "next/navigation"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { NotAWorkspaceMember } from "@/components/workspace-settings/sections"
import { WorkspaceSettingsFrame, WorkspaceSettingsHeader } from "@/components/workspace-settings/settings-frame"
import { useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useWorkspace } from "@/hooks/use-workspaces"
import { isMissingOrHidden } from "@/lib/api/errors"

export function SettingsLoading() {
  return <p role="status" className="px-list-gap py-3 text-body text-muted-foreground">Loading…</p>
}

export function WorkspaceSettingsRoute({ children }: Readonly<{ children: React.ReactNode }>) {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const workspace = useWorkspace(workspaceId)
  const members = useWorkspaceMembers(workspaceId)

  if (isMissingOrHidden(members.error)) {
    return (
      <>
        <header className="flex items-center px-list-gap py-3">
          <SidebarTrigger label="Workspace and boards" />
        </header>
        <NotAWorkspaceMember />
      </>
    )
  }

  return (
    <>
      <WorkspaceSettingsHeader workspaceId={workspaceId} name={workspace.data?.name} />
      <div className="flex-1 overflow-y-auto">
        <ApiErrorNotice state={members.error} onRetry={() => void members.refetch()} className="mx-list-gap" />
        {!members.isError && (
          <WorkspaceSettingsFrame workspaceId={workspaceId} memberCount={members.data?.totalCount}>
            {children}
          </WorkspaceSettingsFrame>
        )}
      </div>
    </>
  )
}
