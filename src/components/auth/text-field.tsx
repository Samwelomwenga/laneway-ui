"use client"

import type { ComponentProps } from "react"
import type { FieldValues, Path } from "react-hook-form"
import { Controller, useFormContext } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { describedBy } from "@/lib/auth/form-values"

type InputProps = Pick<ComponentProps<"input">, "type" | "autoComplete" | "maxLength">

type TextFieldProps<T extends FieldValues> = Readonly<InputProps & {
  name: Path<T>
  label: string
  hint?: string
}>

export function TextField<T extends FieldValues>({ name, label, hint, ...input }: TextFieldProps<T>) {
  const { control } = useFormContext<T>()

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Input
            {...field}
            {...input}
            id={name}
            aria-invalid={fieldState.invalid || undefined}
            aria-describedby={describedBy(name, fieldState.invalid, hint !== undefined)}
          />
          <FieldError id={`${name}-error`}>{fieldState.error?.message}</FieldError>
          {hint !== undefined && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>}
        </Field>
      )}
    />
  )
}
