"use client"

import type { WorkspaceChange, WorkspaceVisibility } from "@/types/api/workspace"
import type { GeneralFieldErrors } from "@/types/workspace"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, FormProvider, useForm, useFormState } from "react-hook-form"
import { TextField } from "@/components/auth/text-field"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { VISIBILITY } from "@/components/workspace-settings/sections"
import { useUnsaved } from "@/hooks/use-unsaved"
import { NAME_MAX_LENGTH, WORKSPACE_DESCRIPTION_MAX_LENGTH, workspaceSchema } from "@/lib/board-schemas"

type GeneralFormProps = Readonly<{
  workspace: WorkspaceChange
  onSave: (change: WorkspaceChange) => Promise<"saved" | "failed">
  saving: boolean
  fieldErrors?: GeneralFieldErrors
  error?: string
}>

const VISIBILITIES = Object.keys(VISIBILITY) as WorkspaceVisibility[]

export function GeneralForm({ workspace, onSave, saving, fieldErrors, error }: GeneralFormProps) {
  const form = useForm({
    resolver: zodResolver(workspaceSchema),
    values: workspace,
    resetOptions: { keepDirtyValues: true },
    errors: fieldErrors && {
      ...(fieldErrors.name !== undefined && {
        name: { type: "server", message: fieldErrors.name },
      }),
      ...(fieldErrors.description !== undefined && {
        description: { type: "server", message: fieldErrors.description },
      }),
    },
  })
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty
    ? "Change the workspace"
    : null)

  return (
    <FormProvider {...form}>
      <form
        noValidate
        aria-label="General"
        className="flex max-w-xl flex-col gap-form-gap"
        onSubmit={(event) => {
          void form.handleSubmit(async (values) => {
            if (await onSave(values) === "saved")
              form.reset(values)
          })(event)
        }}
      >
        <FieldSet disabled={saving}>
          <FieldGroup>
            <TextField name="name" label="Name" autoComplete="off" maxLength={NAME_MAX_LENGTH} />
            <Controller
              control={form.control}
              name="description"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || undefined}>
                  <FieldLabel htmlFor="description">Description</FieldLabel>
                  <Textarea
                    {...field}
                    id="description"
                    maxLength={WORKSPACE_DESCRIPTION_MAX_LENGTH}
                    aria-invalid={fieldState.invalid || undefined}
                    aria-describedby={fieldState.invalid
                      ? "description-error"
                      : undefined}
                  />
                  <FieldError id="description-error">{fieldState.error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="visibility"
              render={({ field }) => (
                <FieldSet>
                  <FieldLegend variant="label">Visibility</FieldLegend>
                  <RadioGroup value={field.value} onValueChange={field.onChange}>
                    {VISIBILITIES.map(visibility => (
                      <FieldLabel key={visibility} htmlFor={`workspace-visibility-${visibility}`}>
                        <Field orientation="horizontal">
                          <RadioGroupItem id={`workspace-visibility-${visibility}`} value={visibility} />
                          <FieldContent>
                            <span className="flex items-center gap-1.5">
                              <Icon icon={VISIBILITY[visibility].icon} size="meta" />
                              {visibility}
                            </span>
                            <FieldDescription>{VISIBILITY[visibility].help}</FieldDescription>
                          </FieldContent>
                        </Field>
                      </FieldLabel>
                    ))}
                  </RadioGroup>
                </FieldSet>
              )}
            />
          </FieldGroup>
        </FieldSet>
        {error !== undefined && <FieldError>{error}</FieldError>}
        <div>
          <Button type="submit" disabled={!isDirty || saving}>
            {saving
              ? "Saving…"
              : "Save"}
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}
