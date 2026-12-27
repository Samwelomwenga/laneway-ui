"use client"

import type { WorkspaceRole } from "@/types/api/membership"
import type { WorkspaceMember, WorkspaceMemberEdits, WorkspaceMemberWrite } from "@/types/people"
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons"
import { useId, useRef, useState } from "react"
import { Icon } from "@/components/icon"
import { MemberAvatar } from "@/components/members/member-avatar"
import { PendingDeletionBadge } from "@/components/members/pending-deletion-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { RefusalLines } from "@/components/workspace-settings/refusal-lines"
import { isLastAdmin, WORKSPACE_ROLE_ITEMS } from "@/lib/members"

type MemberListProps = Readonly<WorkspaceMemberEdits & {
  members: WorkspaceMember[]
  viewerId: string | undefined
  allMembersLoaded: boolean
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
}>

type Refusal = { memberId: string, messages: string[] }

export function WorkspaceMemberList({ members, viewerId, allMembersLoaded, hasNextPage, isFetchingNextPage, onLoadMore, onChangeRole, onRemove, onLeave }: MemberListProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState("")
  const [refusal, setRefusal] = useState<Refusal>()

  async function write(member: WorkspaceMember, run: () => WorkspaceMemberWrite, saved: string) {
    setRefusal(undefined)
    const result = await run()
    if (result.status === "saved")
      setStatus(saved)
    else if (result.status === "refused")
      setRefusal({ memberId: member.id, messages: result.messages })
  }

  function remove(member: WorkspaceMember) {
    if (!onRemove)
      return
    rootRef.current?.focus()
    void write(member, async () => onRemove(member), `${member.fullName} is off the workspace.`)
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="outline-none">
      <p role="status" className="sr-only">{status}</p>
      <ul aria-label="Workspace members" className="divide-y">
        {members.map((member) => {
          const isViewer = member.id === viewerId
          const lastAdmin = allMembersLoaded && isLastAdmin(members, member)
          return (
            <MemberRow
              key={member.id}
              member={member}
              isViewer={isViewer}
              lastAdmin={lastAdmin}
              refusals={refusal?.memberId === member.id
                ? refusal.messages
                : []}
              onChangeRole={onChangeRole && (role => void write(member, async () => onChangeRole(member, role), `${member.fullName} is now a workspace ${role.toLowerCase()}.`))}
              onRemove={!isViewer && onRemove
                ? () => remove(member)
                : undefined}
              onLeave={isViewer && onLeave
                ? () => void write(member, onLeave, "You left the workspace.")
                : undefined}
            />
          )
        })}
      </ul>
      {hasNextPage && (
        <Button variant="secondary" className="mt-4" disabled={isFetchingNextPage} onClick={onLoadMore}>
          {isFetchingNextPage ? "Loading…" : "Load more"}
        </Button>
      )}
    </div>
  )
}

type MemberRowProps = Readonly<{
  member: WorkspaceMember
  isViewer: boolean
  lastAdmin: boolean
  refusals: string[]
  onChangeRole: ((role: WorkspaceRole) => void) | undefined
  onRemove: (() => void) | undefined
  onLeave: (() => void) | undefined
}>

function MemberRow({ member, isViewer, lastAdmin, refusals, onChangeRole, onRemove, onLeave }: MemberRowProps) {
  const noteId = useId()
  const showNote = lastAdmin && onChangeRole !== undefined
  return (
    <li className="flex flex-col gap-1.5 py-2.5">
      <div className="flex items-center gap-3">
        <MemberAvatar member={member} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-card-title">
            <span className="min-w-0 truncate">{member.fullName}</span>
            {isViewer && <span className="text-meta text-muted-foreground">(you)</span>}
            {member.pendingDeletion && <PendingDeletionBadge />}
          </span>
          <span className="truncate text-meta text-muted-foreground">{`@${member.username}`}</span>
        </span>
        {onChangeRole
          ? (
              <Select<WorkspaceRole>
                items={WORKSPACE_ROLE_ITEMS}
                value={member.role}
                disabled={lastAdmin}
                onValueChange={(role) => {
                  if (role !== null && role !== member.role)
                    onChangeRole(role)
                }}
              >
                <SelectTrigger aria-label={`Role for ${member.fullName}`} aria-describedby={showNote ? noteId : undefined} className="w-28" />
                <SelectContent>
                  {WORKSPACE_ROLE_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )
          : <Badge variant="secondary">{member.role}</Badge>}
        {(onRemove ?? onLeave) && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" />}>
              <Icon icon={MoreHorizontalIcon} />
              <span className="sr-only">{`More for ${member.fullName}`}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onRemove && <DropdownMenuItem onClick={onRemove}>Remove from workspace</DropdownMenuItem>}
              {onLeave && <DropdownMenuItem disabled={lastAdmin} onClick={onLeave}>Leave workspace</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {showNote && <p id={noteId} className="ms-11 text-meta text-muted-foreground">Make someone else an admin first. A workspace always needs one.</p>}
      <RefusalLines messages={refusals} className="ms-11" />
    </li>
  )
}
