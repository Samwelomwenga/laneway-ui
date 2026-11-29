"use client"

import type { FieldValues, Path } from "react-hook-form"
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { Controller, useFormContext } from "react-hook-form"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { describedBy } from "@/lib/auth/form-values"

type PasswordFieldProps<T extends FieldValues> = Readonly<{
  name: Path<T>
  label: string
  hint?: string
  autoComplete: string
  labelAction?: React.ReactNode
}>

export function PasswordField<T extends FieldValues>({ name, label, hint, autoComplete, labelAction }: PasswordFieldProps<T>) {
  const { control } = useFormContext<T>()
  const [shown, setShown] = useState(false)

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <div className="flex items-baseline justify-between gap-2">
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            {labelAction !== undefined && <span className="text-meta">{labelAction}</span>}
          </div>
          <div className="relative">
            <Input
              {...field}
              id={name}
              type={shown ? "text" : "password"}
              autoComplete={autoComplete}
              className="pr-10"
              aria-invalid={fieldState.invalid || undefined}
              aria-describedby={describedBy(name, fieldState.invalid, hint !== undefined)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              aria-controls={name}
              onClick={() => setShown(current => !current)}
            >
              <Icon icon={shown ? ViewOffSlashIcon : ViewIcon} />
              <span className="sr-only">{shown ? "Hide password" : "Show password"}</span>
            </Button>
          </div>
          <FieldError id={`${name}-error`}>{fieldState.error?.message}</FieldError>
          {hint !== undefined && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>}
        </Field>
      )}
    />
  )
}
