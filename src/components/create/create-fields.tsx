"use client"

import type { FieldValues, Path } from "react-hook-form"
import { Controller, useFormContext } from "react-hook-form"
import { TextField } from "@/components/auth/text-field"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { VISIBILITY_ICON } from "@/components/visibility-icon"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { ApiError } from "@/lib/api/errors"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { NAME_MAX_LENGTH, nameCopy } from "@/lib/board-schemas"

type Visibility = keyof typeof VISIBILITY_ICON

export function NameField() {
  return <TextField name="name" label="Name" autoComplete="off" maxLength={NAME_MAX_LENGTH} />
}

export function VisibilityField<T extends FieldValues>({ options }: Readonly<{ options: readonly Visibility[] }>) {
  const { control } = useFormContext<T>()
  return (
    <Controller
      control={control}
      name={"visibility" as Path<T>}
      render={({ field }) => (
        <FieldSet>
          <FieldLegend variant="label">Visibility</FieldLegend>
          <RadioGroup value={field.value} onValueChange={field.onChange} className="sm:auto-cols-fr sm:grid-flow-col">
            {options.map(visibility => (
              <FieldLabel key={visibility} htmlFor={`visibility-${visibility}`}>
                <Field orientation="horizontal">
                  <RadioGroupItem id={`visibility-${visibility}`} value={visibility} />
                  <Icon icon={VISIBILITY_ICON[visibility]} size="meta" />
                  {visibility}
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>
      )}
    />
  )
}

export function nameError(error: Error): string | undefined {
  if (!(error instanceof ApiError) || error.status !== 400) {
    return undefined
  }
  const failure = error.errors.find(fieldError => fieldError.field === "name")
  switch (failure?.code) {
    case undefined:
      return undefined
    case "required":
      return nameCopy.empty
    case "tooLong":
      return nameCopy.tooLong(NAME_MAX_LENGTH)
    default:
      return FALLBACK_ERROR_COPY
  }
}

type CreateActionsProps = Readonly<{
  error: Error | null
  busy: boolean
  label: string
  onCancel: () => void
}>

export function CreateActions({ error, busy, label, onCancel }: CreateActionsProps) {
  return (
    <>
      {error !== null && nameError(error) === undefined && (
        <p role="alert" className="text-body text-destructive">{apiErrorCopy(error)}</p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy
            ? "Creating…"
            : label}
        </Button>
      </div>
    </>
  )
}
