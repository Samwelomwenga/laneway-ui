"use client"

import type { BoardMember, Viewer } from "@/types/board"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { observersMayComment } from "@/lib/members"

const anyOf = new Intl.ListFormat("en-US", { type: "disjunction" })

function observerNoteText(viewer: Viewer, admins: readonly BoardMember[]) {
  if (viewer.role === "none")
    return "You're reading a public board. You can't change it."
  const reach = observersMayComment(viewer)
    ? "You can read this board and comment on cards, but you can't change it."
    : "You can read this board, but you can't change it."
  const ask = admins.length === 0
    ? "To edit, ask an admin to change your role."
    : `To edit, ask an admin to change your role: ${anyOf.format(admins.map(admin => admin.fullName))}.`
  return `You're an observer. ${reach} ${ask}`
}

export function ObserverNote({
  viewer,
  admins,
  onDismiss,
}: Readonly<{
  viewer: Viewer
  admins: readonly BoardMember[]
  onDismiss: () => void
}>) {
  return (
    <div
      role="note"
      className="mx-list-gap flex items-start gap-2 rounded-card bg-secondary py-2 ps-4 pe-2 text-secondary-foreground"
    >
      <p className="min-w-0 flex-1 py-1 text-pretty">{observerNoteText(viewer, admins)}</p>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDismiss}
      >
        <Icon icon={Cancel01Icon} />
        <span className="sr-only">Dismiss</span>
      </Button>
    </div>
  )
}
