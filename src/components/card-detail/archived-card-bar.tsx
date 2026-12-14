"use client"

import { useState } from "react"
import { DeleteConfirmation } from "@/components/delete-confirmation"
import { Button } from "@/components/ui/button"

export type ArchivedCardBarProps = Readonly<{
  onRestore?: () => void
  restoring?: boolean
  onDelete?: () => void
  deleting?: boolean
  error?: string
}>

export function ArchivedCardBar({ title, onRestore, restoring = false, onDelete, deleting = false, error }: ArchivedCardBarProps & Readonly<{ title: string }>) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div role="note" className="flex flex-col gap-2 rounded-card bg-secondary py-2 ps-4 pe-2 text-secondary-foreground">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 py-1 text-pretty">This card is archived.</p>
        {onRestore && (
          <Button variant="secondary" disabled={restoring || deleting} onClick={onRestore}>
            {restoring
              ? "Restoring…"
              : "Restore"}
          </Button>
        )}
        {onDelete && !confirming && (
          <Button variant="ghost" className="text-destructive" disabled={restoring} onClick={() => setConfirming(true)}>Delete</Button>
        )}
      </div>
      {onDelete && confirming && (
        <DeleteConfirmation
          question={`Delete ${title}? This can't be undone.`}
          onDelete={onDelete}
          onCancel={() => setConfirming(false)}
          deleting={deleting}
        />
      )}
      {error !== undefined && <p role="alert" className="text-meta text-destructive">{error}</p>}
    </div>
  )
}
