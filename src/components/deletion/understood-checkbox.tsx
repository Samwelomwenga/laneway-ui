import type { ComponentProps } from "react"
import { ConfirmCheckbox } from "@/components/auth/confirm-checkbox"

type UnderstoodCheckboxProps = Readonly<Pick<ComponentProps<typeof ConfirmCheckbox>, "checked" | "onCheckedChange"> & {
  deletionDate: string
}>

export function UnderstoodCheckbox({ deletionDate, checked, onCheckedChange }: UnderstoodCheckboxProps) {
  return (
    <ConfirmCheckbox id="understood" checked={checked} onCheckedChange={onCheckedChange}>
      {`I understand my account is deleted on ${deletionDate} unless I sign in and cancel.`}
    </ConfirmCheckbox>
  )
}
