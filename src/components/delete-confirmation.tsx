import { Button } from "@/components/ui/button"

type DeleteConfirmationProps = Readonly<{
  question: string
  onDelete: () => void
  onCancel: () => void
  deleting?: boolean
}>

export function DeleteConfirmation({ question, onDelete, onCancel, deleting = false }: DeleteConfirmationProps) {
  return (
    <div role="group" aria-label="Confirm delete" className="flex flex-col gap-2 rounded-card bg-destructive/10 p-3">
      <p className="text-body text-pretty">{question}</p>
      <div className="flex gap-2">
        <Button variant="destructive" disabled={deleting} onClick={onDelete}>
          {deleting
            ? "Deleting…"
            : "Delete"}
        </Button>
        <Button variant="ghost" disabled={deleting} onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  )
}
