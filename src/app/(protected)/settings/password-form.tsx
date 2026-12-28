"use client"

import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import type { FormClosers } from "@/types/auth"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useFormState } from "react-hook-form"
import { ConfirmedWithGoogle } from "@/app/(protected)/settings/confirm-with-google"
import { confirmedRefusalCopy } from "@/app/(protected)/settings/password-checked-failure"
import { RowForm } from "@/app/(protected)/settings/row-form"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { PasswordField } from "@/components/auth/password-field"
import { useAddPassword, useChangePassword } from "@/hooks/use-auth"
import { useUnsaved } from "@/hooks/use-unsaved"
import { addPasswordSchema, changePasswordSchema } from "@/lib/auth-schemas"

export function ChangePasswordForm({ onDone, onCancel }: Readonly<Pick<FormClosers, "onDone" | "onCancel">>) {
  const changePassword = useChangePassword()
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  })
  const check = usePasswordChecked(form, { currentPassword: "currentPassword", newPassword: "newPassword" }, changePassword)
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? "Change your password" : null)

  return (
    <RowForm
      label="Change password"
      form={form}
      check={check}
      submit={{ children: "Change password" }}
      onSubmit={values => check.submit(values, onDone)}
      onCancel={onCancel}
    >
      <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" />
      <NewPasswordField />
    </RowForm>
  )
}

export function AddPasswordForm({ onDone, onCancel, onChangedElsewhere, confirmation }: Readonly<FormClosers & { confirmation: GoogleConfirmation }>) {
  const addPassword = useAddPassword({ onChangedElsewhere, onFailed: confirmation.onFailed })
  const form = useForm({
    resolver: zodResolver(addPasswordSchema),
    defaultValues: { newPassword: "" },
  })
  const check = usePasswordChecked(form, { newPassword: "newPassword" }, addPassword, confirmedRefusalCopy)
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? "Add a password" : null)

  return (
    <RowForm
      label="Add password"
      form={form}
      check={check}
      submit={{ children: "Add password" }}
      onSubmit={values => check.submit(values, onDone)}
      onCancel={onCancel}
    >
      <ConfirmedWithGoogle />
      <NewPasswordField />
    </RowForm>
  )
}

function NewPasswordField() {
  return (
    <PasswordField
      name="newPassword"
      label="New password"
      hint="Use 8 to 128 characters. Leave out your username, your email, and the word laneway."
      autoComplete="new-password"
    />
  )
}
