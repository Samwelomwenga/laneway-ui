"use client"

import type { UseMutationResult } from "@tanstack/react-query"
import type { CurrentPassword } from "@/types/api/auth"
import type { FormClosers } from "@/types/auth"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useFormState } from "react-hook-form"
import { RowForm } from "@/app/(protected)/settings/row-form"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { googleButtonClassName, GoogleMark } from "@/components/auth/google-button"
import { PasswordField } from "@/components/auth/password-field"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { useLinkGoogle, useUnlinkGoogle } from "@/hooks/use-auth"
import { useUnsaved } from "@/hooks/use-unsaved"
import { ApiError } from "@/lib/api/errors"
import { linkPasswordSchema } from "@/lib/auth-schemas"

function googleDownCopy(error: Error): string | null {
  return error instanceof ApiError && error.status === 503
    ? apiErrorCopy(error)
    : null
}

function useLinkPasswordForm<Data>(lostChange: string, mutation: UseMutationResult<Data, Error, CurrentPassword>) {
  const form = useForm({
    resolver: zodResolver(linkPasswordSchema),
    defaultValues: { linkPassword: "" },
  })
  const check = usePasswordChecked(form, { password: "linkPassword" }, mutation, googleDownCopy)
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? lostChange : null)
  return { form, check }
}

export function LinkGoogleForm({ onCancel, onChangedElsewhere }: Readonly<Pick<FormClosers, "onCancel" | "onChangedElsewhere">>) {
  const { form, check } = useLinkPasswordForm("Link Google", useLinkGoogle({ onChangedElsewhere }))

  return (
    <RowForm
      label="Link Google"
      form={form}
      check={check}
      submit={{
        variant: "secondary",
        className: googleButtonClassName,
        children: (
          <>
            <GoogleMark />
            Link Google
          </>
        ),
      }}
      onSubmit={({ linkPassword }) => check.submit({ password: linkPassword }, ({ url }) => {
        form.reset()
        location.assign(url)
      })}
      onCancel={onCancel}
    >
      <PasswordField name="linkPassword" label="Password" autoComplete="current-password" />
    </RowForm>
  )
}

export function UnlinkGoogleForm({ onDone, onCancel, onChangedElsewhere }: Readonly<FormClosers>) {
  const { form, check } = useLinkPasswordForm("Unlink Google", useUnlinkGoogle({ onChangedElsewhere }))

  return (
    <RowForm
      label="Unlink Google"
      form={form}
      check={check}
      submit={{ variant: "destructive", children: "Unlink Google" }}
      onSubmit={({ linkPassword }) => check.submit({ password: linkPassword }, onDone)}
      onCancel={onCancel}
    >
      <p className="text-body">You'll sign in with your email and password only. We'll sign out your other devices.</p>
      <PasswordField name="linkPassword" label="Password" autoComplete="current-password" />
    </RowForm>
  )
}
