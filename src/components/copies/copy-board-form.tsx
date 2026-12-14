"use client"

import type { BoardCopy } from "@/lib/board-schemas"
import type { CopyFormState, DestinationAccess, WorkspaceChoice } from "@/types/copies"
import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { Controller, FormProvider, useForm } from "react-hook-form"
import { TextField } from "@/components/auth/text-field"
import { CopyFooter, KeepFields, noticeOf, serverErrors } from "@/components/copies/copy-form-parts"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { BOARD_COPY_KEEP_PARTS, boardCopySchema, dropPartsMissingCards, NAME_MAX_LENGTH, needsCards } from "@/lib/board-schemas"
import { copyFailure } from "@/lib/copies/copy-failure"

type CopyBoardFormProps = Readonly<CopyFormState & {
  name: string
  workspaceId: string
  workspaces: WorkspaceChoice[]
  access: DestinationAccess
  onWorkspaceChange: (workspaceId: string) => void
  onLoadMore?: () => void
  loadingMore?: boolean
  onSubmit: (copy: BoardCopy) => void
  onCancel: () => void
}>

export function CopyBoardForm({ name, workspaceId, workspaces, access, onWorkspaceChange, onLoadMore, loadingMore = false, pending, error, onSubmit, onCancel }: CopyBoardFormProps) {
  const failure = copyFailure(error, "Couldn't start the copy.")
  const form = useForm<BoardCopy>({
    resolver: zodResolver(boardCopySchema),
    defaultValues: {
      name: `${name} copy`,
      workspaceId,
      keep: [...BOARD_COPY_KEEP_PARTS],
    },
    errors: serverErrors(failure),
  })

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col px-6 pt-2 pb-6"
        onSubmit={(event) => {
          void form.handleSubmit(copy => onSubmit({
            ...copy,
            keep: dropPartsMissingCards(copy.keep),
          }))(event)
        }}
      >
        <FieldGroup>
          <TextField name="name" label="Name" autoComplete="off" maxLength={NAME_MAX_LENGTH} />
          <Controller
            control={form.control}
            name="workspaceId"
            render={({ field, fieldState }) => (
              <WorkspaceField
                workspaces={workspaces}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next)
                  onWorkspaceChange(next)
                }}
                error={fieldState.error?.message}
                onLoadMore={onLoadMore}
                loadingMore={loadingMore}
              />
            )}
          />
          <Controller
            control={form.control}
            name="keep"
            render={({ field }) => (
              <KeepFields
                parts={BOARD_COPY_KEEP_PARTS}
                value={field.value}
                onChange={field.onChange}
                disabled={part => needsCards(part) && !field.value.includes("cards")}
              />
            )}
          />
          <p className="text-meta text-muted-foreground">
            The copy is private, and you're its only member. Comments, activity, and archived items stay behind.
          </p>
          <CopyFooter notice={noticeOf(failure)} access={access} pending={pending} onCancel={onCancel} />
        </FieldGroup>
      </form>
    </FormProvider>
  )
}

type WorkspaceFieldProps = Readonly<{
  workspaces: WorkspaceChoice[]
  value: string
  onChange: (workspaceId: string) => void
  error: string | undefined
  onLoadMore: (() => void) | undefined
  loadingMore: boolean
}>

function WorkspaceField({ workspaces, value, onChange, error, onLoadMore, loadingMore }: WorkspaceFieldProps) {
  const fieldId = useId()
  const items = workspaces.map(workspace => ({ value: workspace.id, label: workspace.name }))
  return (
    <Field data-invalid={error !== undefined || undefined}>
      <FieldLabel htmlFor={fieldId}>Workspace</FieldLabel>
      <Select
        items={items}
        value={value === ""
          ? null
          : value}
        onValueChange={next => next !== null && onChange(next)}
      >
        <SelectTrigger id={fieldId} aria-invalid={error !== undefined || undefined} />
        <SelectContent>
          {items.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {onLoadMore && (
        <Button type="button" variant="link" size="inline" className="self-start" disabled={loadingMore} onClick={onLoadMore}>
          {loadingMore
            ? "Loading…"
            : "Load more workspaces"}
        </Button>
      )}
      <FieldError>{error}</FieldError>
    </Field>
  )
}
