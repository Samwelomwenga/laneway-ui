"use client"

import type { Invite } from "@/types/people"
import { Mail01Icon } from "@hugeicons/core-free-icons"
import { formatDistanceToNowStrict } from "date-fns"
import { useId } from "react"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"

export type InviteListProps = Readonly<{
  invites: Invite[]
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
  onRevoke: ((invite: Invite) => void) | undefined
}>

function endsIn(expiresAt: string) {
  return `Ends in ${formatDistanceToNowStrict(expiresAt, { unit: "day", roundingMethod: "ceil" })}`
}

export function InviteRows({ invites, hasNextPage, isFetchingNextPage, onLoadMore, onRevoke, label }: InviteListProps & Readonly<{ label?: string }>) {
  return (
    <>
      <ul aria-label={label} className="flex flex-col gap-3">
        {invites.map(invite => (
          <li key={invite.id} className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Icon icon={Mail01Icon} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-card-title">{invite.email}</p>
              <p className="truncate text-meta text-muted-foreground">
                {[
                  invite.roleName,
                  ...(invite.invitedBy === undefined
                    ? []
                    : [`Invited by ${invite.invitedBy}`]),
                  endsIn(invite.expiresAt),
                ].join(" · ")}
              </p>
            </div>
            {onRevoke && (
              <Button variant="ghost" className="px-2.5" onClick={() => onRevoke(invite)}>
                Revoke
                <span className="sr-only">{` the invite for ${invite.email}`}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <Button variant="secondary" className="self-start" disabled={isFetchingNextPage} onClick={onLoadMore}>
          {isFetchingNextPage ? "Loading…" : "Load more"}
        </Button>
      )}
    </>
  )
}

export function InviteList(props: InviteListProps) {
  const headingId = useId()
  if (props.invites.length === 0)
    return null
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h3 id={headingId} className="flex items-baseline gap-2 text-heading">
        Invites
        <span className="text-meta text-muted-foreground">{props.invites.length}</span>
      </h3>
      <InviteRows {...props} />
    </section>
  )
}
