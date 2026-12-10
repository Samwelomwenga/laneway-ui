"use client"

import { useQuery } from "@tanstack/react-query"
import { redirect, useParams } from "next/navigation"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { GeneralDetails, SectionHeading, WorkspaceMemberList } from "@/components/workspace-settings/sections"
import { useMediaQuery } from "@/hooks/use-media-query"
import { profileQueries } from "@/hooks/use-profile"
import { useWorkspaceMembers } from "@/hooks/use-workspace-members"
import { useWorkspace } from "@/hooks/use-workspaces"
import { workspaceSettingsHref } from "@/lib/routes"

const DESKTOP = "(min-width: 64rem)"

function Loading() {
  return <p role="status" className="text-body text-muted-foreground">Loading…</p>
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

export function MembersPane() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const members = useWorkspaceMembers(workspaceId)
  const profile = useQuery(profileQueries.me())
  return (
    <>
      <SectionHeading title="Members" description="Members see every board that isn't Private. Admins change the workspace and its members." />
      {members.isPending && <Loading />}
      {members.data && (
        <WorkspaceMemberList
          members={members.data.members}
          viewerId={profile.data?.id}
          hasNextPage={members.hasNextPage}
          isFetchingNextPage={members.isFetchingNextPage}
          onLoadMore={() => void members.fetchNextPage()}
        />
      )}
    </>
  )
}
