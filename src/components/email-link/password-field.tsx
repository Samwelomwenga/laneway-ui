"use client"

import type { FieldValues, Path } from "react-hook-form"
import { useState } from "react"
import { Controller, useFormContext } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type PasswordFieldProps<T extends FieldValues> = Readonly<{
  name: Path<T>
  label: string
  hint: string
  autoComplete: string
}>

export function PasswordField<T extends FieldValues>({ name, label, hint, autoComplete }: PasswordFieldProps<T>) {
  const { control } = useFormContext<T>()
  const [shown, setShown] = useState(false)

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <div className="flex gap-2">
            <Input
              {...field}
              id={name}
              type={shown ? "text" : "password"}
              autoComplete={autoComplete}
              aria-invalid={fieldState.invalid || undefined}
              aria-describedby={fieldState.invalid
                ? `${name}-error ${name}-hint`
                : `${name}-hint`}
            />
            <Button
              type="button"
              variant="ghost"
              aria-controls={name}
              onClick={() => setShown(current => !current)}
            >
              {shown ? "Hide" : "Show"}
            </Button>
          </div>
          <FieldError id={`${name}-error`}>{fieldState.error?.message}</FieldError>
          <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>
        </Field>
      )}
    />
  )
}
