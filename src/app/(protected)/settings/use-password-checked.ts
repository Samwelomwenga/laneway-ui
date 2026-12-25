"use client"

import type { UseMutationResult } from "@tanstack/react-query"
import type { FieldValues, Path, UseFormReturn } from "react-hook-form"
import type { PasswordCheckedFailure } from "@/types/auth"
import { passwordCheckedFailure } from "@/app/(protected)/settings/password-checked-failure"
import { useSignInBlock } from "@/app/(protected)/settings/sign-in-block"
import { SessionEndedError } from "@/lib/api/errors"
import { FALLBACK_ERROR_COPY, tooManyIncorrectPasswordsCopy } from "@/lib/auth/error-copy"

/**
 * An API field missing from `fields` shows its copy as `notice`. `refusalCopy` words the errors only
 * this form's endpoint sends, and returns null for the rest.
 */
export function usePasswordChecked<T extends FieldValues, Data, Variables>(
  form: UseFormReturn<T>,
  fields: Readonly<Partial<Record<string, Path<T>>>>,
  mutation: UseMutationResult<Data, Error, Variables>,
  refusalCopy: (error: Error) => string | null = () => null,
) {
  const block = useSignInBlock()

  function failureOf(error: Error): PasswordCheckedFailure {
    const message = refusalCopy(error)
    return message === null
      ? passwordCheckedFailure(error)
      : { reason: "refused", message }
  }

  function submit(variables: Variables, onDone?: (data: Data) => void) {
    mutation.mutate(variables, {
      onSuccess: data => onDone?.(data),
      onError: (error) => {
        if (error instanceof SessionEndedError) {
          return
        }
        const failure = failureOf(error)
        if (failure.reason === "blocked") {
          block.report(failure.retryAfterSeconds)
        }
        if (failure.reason === "invalid") {
          for (const [apiField, message = FALLBACK_ERROR_COPY] of Object.entries(failure.errors)) {
            const field = fields[apiField]
            if (field !== undefined) {
              form.setError(field, { type: "server", message })
            }
          }
        }
      },
    })
  }

  const failure = mutation.error === null || mutation.error instanceof SessionEndedError
    ? null
    : failureOf(mutation.error)

  return {
    submit,
    pending: mutation.isPending,
    blocked: block.blocked,
    notice: failure === null
      ? null
      : noticeOf(failure, fields, block.blocked, block.secondsLeft),
  }
}

function noticeOf(failure: PasswordCheckedFailure, fields: Readonly<Partial<Record<string, unknown>>>, blocked: boolean, secondsLeft: number): string | null {
  switch (failure.reason) {
    case "blocked":
      return blocked
        ? tooManyIncorrectPasswordsCopy(secondsLeft)
        : null
    case "refused":
      return failure.message
    case "failed":
      return FALLBACK_ERROR_COPY
    case "invalid": {
      const unplaced = Object.entries(failure.errors).find(([apiField]) => fields[apiField] === undefined)
      return unplaced === undefined
        ? null
        : unplaced[1] ?? FALLBACK_ERROR_COPY
    }
  }
}
