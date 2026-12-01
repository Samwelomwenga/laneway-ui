"use client"

import type { UseQueryResult } from "@tanstack/react-query"
import type { SignUpValues } from "@/app/(public)/sign-up/sign-up-form"
import { useQuery } from "@tanstack/react-query"
import { Controller, useFormContext, useWatch } from "react-hook-form"
import { isUsername, normalizeUsername, USERNAME_COPY } from "@/app/(public)/sign-up/username-copy"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { usernameQueries } from "@/hooks/use-username"
import { accountFreeCopy } from "@/lib/auth/error-copy"

type UsernameStatus = "idle" | "invalid" | "checking" | "available" | "taken" | "unchecked"

function usernameStatus(name: string, check: UseQueryResult<boolean>): UsernameStatus {
  if (name === "") {
    return "idle"
  }
  if (!isUsername(name)) {
    return "invalid"
  }
  switch (check.status) {
    case "pending":
      return "checking"
    case "error":
      return "unchecked"
    case "success":
      return check.data
        ? "available"
        : "taken"
  }
}

function UsernameMessage({ status, id }: Readonly<{ status: UsernameStatus, id: string }>) {
  switch (status) {
    case "taken":
      return <FieldError id={id}>{USERNAME_COPY.taken}</FieldError>
    case "invalid":
      return <FieldError id={id}>{USERNAME_COPY.format}</FieldError>
    case "available":
      return <FieldDescription id={id} className="text-success">{USERNAME_COPY.available}</FieldDescription>
    case "unchecked":
      return <FieldDescription id={id}>{accountFreeCopy.usernameCheckUnavailable}</FieldDescription>
    case "checking":
      return <FieldDescription id={id}>{USERNAME_COPY.checking}</FieldDescription>
    case "idle":
      return <FieldDescription id={id}>{USERNAME_COPY.hint}</FieldDescription>
  }
}

export function UsernameField() {
  const { control } = useFormContext<SignUpValues>()
  const name = normalizeUsername(useWatch({ control, name: "username" }))
  const check = useQuery({
    ...usernameQueries.available(name),
    enabled: isUsername(name),
  })
  const status = usernameStatus(name, check)
  const messageId = "username-message"

  return (
    <Controller
      control={control}
      name="username"
      render={({ field, fieldState }) => {
        const invalid = fieldState.invalid || status === "taken" || status === "invalid"
        return (
          <Field data-invalid={invalid || undefined}>
            <FieldLabel htmlFor="username">Username</FieldLabel>
            <Input
              {...field}
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={invalid || undefined}
              aria-describedby={messageId}
            />
            {fieldState.error
              ? <FieldError id={messageId}>{fieldState.error.message}</FieldError>
              : <UsernameMessage status={status} id={messageId} />}
          </Field>
        )
      }}
    />
  )
}
