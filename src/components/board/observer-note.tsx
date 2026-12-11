"use client"

import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"

export function ObserverNote({ text, onDismiss }: Readonly<{ text: string, onDismiss: () => void }>) {
  return (
    <div
      role="note"
      className="mx-list-gap flex items-start gap-2 rounded-card bg-secondary py-2 ps-4 pe-2 text-secondary-foreground"
    >
      <p className="min-w-0 flex-1 py-1 text-pretty">{text}</p>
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
