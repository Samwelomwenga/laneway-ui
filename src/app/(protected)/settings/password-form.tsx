"use client"

import type { FormClosers } from "@/types/auth"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useFormState } from "react-hook-form"
import { ConfirmedWithGoogle } from "@/app/(protected)/settings/confirm-with-google"
import { RowForm } from "@/app/(protected)/settings/row-form"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { PasswordField } from "@/components/auth/password-field"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { useAddPassword, useChangePassword } from "@/hooks/use-auth"
import { useUnsaved } from "@/hooks/use-unsaved"
import { ApiError } from "@/lib/api/errors"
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

/** The 429 here is a rate limit, never a sign-in block, because the user has no password to get wrong. */
function addRefusalCopy(error: Error): string | null {
  return error instanceof ApiError && error.status === 429
    ? apiErrorCopy(error)
    : null
}

export function AddPasswordForm({ onDone, onCancel, onChangedElsewhere, onUnconfirmed }: Readonly<FormClosers & { onUnconfirmed: () => void }>) {
  const addPassword = useAddPassword({ onChangedElsewhere, onUnconfirmed })
  const form = useForm({
    resolver: zodResolver(addPasswordSchema),
    defaultValues: { newPassword: "" },
  })
  const check = usePasswordChecked(form, { newPassword: "newPassword" }, addPassword, addRefusalCopy)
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
