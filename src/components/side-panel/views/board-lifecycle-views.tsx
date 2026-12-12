"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

type ArchiveBoardViewProps = Readonly<{
  onArchive: () => void
  archiving?: boolean
}>

export function ArchiveBoardView({ onArchive, archiving = false }: ArchiveBoardViewProps) {
  return (
    <div className="flex flex-col items-start gap-form-gap px-6 pt-2 pb-6">
      <p className="text-body text-pretty">An archived board is read-only for everyone until an admin restores it.</p>
      <Button disabled={archiving} onClick={onArchive}>
        {archiving
          ? "Archiving…"
          : "Archive"}
      </Button>
    </div>
  )
}

type RestoreOrDeleteViewProps = Readonly<{
  name: string
  onRestore?: () => void
  restoring?: boolean
  onDelete?: () => void
  deleting?: boolean
}>

export function RestoreOrDeleteView({ name, onRestore, restoring = false, onDelete, deleting = false }: RestoreOrDeleteViewProps) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="flex flex-col items-start gap-form-gap px-6 pt-2 pb-6">
      {onRestore && (
        <Button variant="secondary" disabled={restoring} onClick={onRestore}>
          {restoring
            ? "Restoring…"
            : "Restore"}
        </Button>
      )}
      {onDelete && !confirming && (
        <Button variant="destructive" onClick={() => setConfirming(true)}>Delete board</Button>
      )}
      {onDelete && confirming && (
        <div role="group" aria-label="Confirm delete" className="flex flex-col gap-2 rounded-card bg-destructive/10 p-3">
          <p className="text-body text-pretty">{`Delete ${name} and everything on it? This can't be undone.`}</p>
          <div className="flex gap-2">
            <Button variant="destructive" disabled={deleting} onClick={onDelete}>
              {deleting
                ? "Deleting…"
                : "Delete"}
            </Button>
            <Button variant="ghost" disabled={deleting} onClick={() => setConfirming(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  )
}
