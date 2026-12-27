"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"

type ConfirmCheckboxProps = Readonly<{
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  children: React.ReactNode
}>

export function ConfirmCheckbox({ id, checked, onCheckedChange, children }: ConfirmCheckboxProps) {
  return (
    <Field orientation="horizontal" className="items-start">
      <Checkbox id={id} checked={checked} onCheckedChange={onCheckedChange} className="mt-1" />
      <FieldLabel htmlFor={id} className="text-body">
        <span>{children}</span>
      </FieldLabel>
    </Field>
  )
}
