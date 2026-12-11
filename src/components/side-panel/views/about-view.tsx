"use client"

import type { BoardVisibility } from "@/types/api/board"
import { useId, useState } from "react"
import { Icon } from "@/components/icon"
import { BOARD_VISIBILITY } from "@/components/side-panel/views/board-copy"
import { Button } from "@/components/ui/button"
import { FieldError, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { VISIBILITY_ICON } from "@/components/visibility-icon"
import { useUnsaved } from "@/hooks/use-unsaved"
import { BOARD_DESCRIPTION_MAX_LENGTH, boardDescriptionSchema } from "@/lib/board-schemas"

type AboutViewProps = Readonly<{
  name: string
  description: string
  workspaceName: string | undefined
  visibility: BoardVisibility
  onSaveDescription?: (description: string) => void
}>

export function AboutView({ name, description, workspaceName, visibility, onSaveDescription }: AboutViewProps) {
  return (
    <dl className="flex min-h-0 flex-1 flex-col gap-form-gap overflow-y-auto px-6 pt-2 pb-6">
      <div>
        <dt className="text-meta text-muted-foreground">Name</dt>
        <dd className="text-body break-words">{name}</dd>
      </div>
      <div>
        {onSaveDescription
          ? <DescriptionForm description={description} onSave={onSaveDescription} />
          : (
              <>
                <dt className="text-meta text-muted-foreground">Description</dt>
                <dd className="text-body break-words whitespace-pre-line">
                  {description === ""
                    ? "No description"
                    : description}
                </dd>
              </>
            )}
      </div>
      {workspaceName !== undefined && (
        <div>
          <dt className="text-meta text-muted-foreground">Workspace</dt>
          <dd className="text-body break-words">{workspaceName}</dd>
        </div>
      )}
      <div>
        <dt className="text-meta text-muted-foreground">Visibility</dt>
        <dd className="flex items-center gap-1.5 text-body">
          <Icon icon={VISIBILITY_ICON[visibility]} />
          {visibility}
        </dd>
        <dd className="text-meta text-muted-foreground">{BOARD_VISIBILITY[visibility]}</dd>
      </div>
    </dl>
  )
}

function DescriptionForm({ description, onSave }: Readonly<{ description: string, onSave: (description: string) => void }>) {
  const id = useId()
  const errorId = useId()
  const [saved, setSaved] = useState(description)
  const [draft, setDraft] = useState(description)
  const [error, setError] = useState<string>()
  if (description !== saved) {
    setSaved(description)
    if (draft === saved)
      setDraft(description)
  }
  const dirty = draft !== description
  useUnsaved(dirty
    ? "Change the board's description"
    : null)

  function cancel() {
    setDraft(description)
    setError(undefined)
  }

  return (
    <>
      <dt>
        <FieldLabel htmlFor={id} className="text-meta text-muted-foreground">Description</FieldLabel>
      </dt>
      <dd>
        <form
          noValidate
          className="flex flex-col gap-field-gap"
          onSubmit={(event) => {
            event.preventDefault()
            const parsed = boardDescriptionSchema.safeParse(draft)
            if (!parsed.success) {
              setError(parsed.error.issues[0]?.message)
              return
            }
            setError(undefined)
            onSave(parsed.data)
          }}
        >
          <Textarea
            id={id}
            value={draft}
            maxLength={BOARD_DESCRIPTION_MAX_LENGTH}
            placeholder="What's this board for?"
            aria-invalid={error !== undefined || undefined}
            aria-describedby={error === undefined
              ? undefined
              : errorId}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && dirty) {
                event.stopPropagation()
                cancel()
              }
            }}
          />
          {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
          {dirty && (
            <div className="flex gap-2">
              <Button type="submit">Save</Button>
              <Button type="button" variant="ghost" onClick={cancel}>Cancel</Button>
            </div>
          )}
        </form>
      </dd>
    </>
  )
}
