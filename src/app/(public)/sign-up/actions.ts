"use server"

import type { ApiFieldError } from "@/lib/api/errors"
import type { ApiReply } from "@/lib/api/server-client"
import type { Attempt, TooManyRequests } from "@/lib/auth/form-state"
import { headers } from "next/headers"
import { USERNAME_COPY } from "@/app/(public)/sign-up/username-copy"
import { callApi } from "@/lib/api/server-client"
import { copyForError, FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { formString, tooManyRequestsOr } from "@/lib/auth/form-reply"
import { attemptOf } from "@/lib/auth/form-state"

type SignUpFieldErrors = Partial<Record<"username" | "password", string>>

export type SignUpState
  = | Attempt & { status: "idle" | "failed" }
    | Attempt & { status: "rejected", errors: SignUpFieldErrors, formError?: string }
    | Attempt & TooManyRequests
    | { status: "sent", email: string }

export async function signUp(previous: SignUpState, formData: FormData): Promise<SignUpState> {
  const email = formString(formData, "email")
  const reply = await callApi("/api/v1/auth/sign-up", {
    method: "POST",
    body: {
      firstName: formString(formData, "firstName"),
      lastName: formString(formData, "lastName"),
      username: formString(formData, "username"),
      email,
      password: formString(formData, "password"),
      language: formString(formData, "language"),
      timeZone: formString(formData, "timeZone"),
    },
    incoming: await headers(),
  })

  if (reply.status === 202) {
    return { status: "sent", email }
  }
  return {
    attempt: attemptOf(previous) + 1,
    ...signUpFailure(reply),
  }
}

function signUpFailure(reply: ApiReply<unknown>) {
  const errors = reply.body?.errors ?? []
  switch (reply.status) {
    case 400:
    case 409:
      return errors.length > 0
        ? rejection(errors)
        : { status: "failed" } as const
    default:
      return tooManyRequestsOr(reply, "failed")
  }
}

function rejection(errors: readonly ApiFieldError[]) {
  const byField: SignUpFieldErrors = {}
  let unplaced = false
  for (const error of errors) {
    switch (error.field) {
      case "username":
        byField.username ??= error.code === "duplicate"
          ? USERNAME_COPY.taken
          : USERNAME_COPY.format
        break
      case "password":
        byField.password ??= copyForError(error)
        break
      case null:
      default:
        unplaced = true
    }
  }
  return {
    status: "rejected",
    errors: byField,
    ...(unplaced && { formError: FALLBACK_ERROR_COPY }),
  } as const
}
