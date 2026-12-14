"use client"

import type { BoardVisibility } from "@/types/api/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useFormState } from "react-hook-form"
import { Icon } from "@/components/icon"
import { BOARD_VISIBILITY } from "@/components/side-panel/views/board-settings-labels"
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
  const form = useForm({
    resolver: zodResolver(boardDescriptionSchema),
    values: { description },
    resetOptions: { keepDirtyValues: true },
  })
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty
    ? "Change the board's description"
    : null)

  function cancel() {
    form.reset()
  }

  return (
    <>
      <dt>
        <FieldLabel htmlFor="board-description" className="text-meta text-muted-foreground">Description</FieldLabel>
      </dt>
      <dd>
        <form
          noValidate
          className="flex flex-col gap-field-gap"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              onSave(values.description)
              form.reset(values)
            })(event)
          }}
        >
          <Controller
            control={form.control}
            name="description"
            render={({ field, fieldState }) => (
              <>
                <Textarea
                  {...field}
                  id="board-description"
                  maxLength={BOARD_DESCRIPTION_MAX_LENGTH}
                  placeholder="What's this board for?"
                  aria-invalid={fieldState.invalid || undefined}
                  aria-describedby={fieldState.invalid
                    ? "board-description-error"
                    : undefined}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && isDirty) {
                      event.stopPropagation()
                      cancel()
                    }
                  }}
                />
                {fieldState.error && <FieldError id="board-description-error">{fieldState.error.message}</FieldError>}
              </>
            )}
          />
          {isDirty && (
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
