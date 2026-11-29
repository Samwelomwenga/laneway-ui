"use server"

import type { ApiReply } from "@/lib/api/client"
import type { NotAuthenticated } from "@/lib/auth/not-authenticated"
import { refresh } from "next/cache"
import { copyForError } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-reply"
import { callProtectedApi } from "@/lib/auth/session"

export type PasswordCheckedResult
  = | { ok: true }
    | { ok: false, reason: "invalid", errors: Partial<Record<string, string>> }
    | { ok: false, reason: "blocked", retryAfterSeconds: number }
    | { ok: false, reason: "failed" }
    | NotAuthenticated

const FAILED = { ok: false, reason: "failed" } as const

type EmailChange = { password: string, newEmail: string }

type PasswordChange = { currentPassword: string, newPassword: string }

export async function changeEmail(change: EmailChange, returnTo: string): Promise<PasswordCheckedResult> {
  const result = await postPasswordChecked("/api/v1/auth/change-email", change, returnTo)
  if (result.ok) {
    refresh()
  }
  return result
}

export async function changePassword(change: PasswordChange, returnTo: string): Promise<PasswordCheckedResult> {
  return postPasswordChecked("/api/v1/auth/change-password", change, returnTo)
}

async function postPasswordChecked(path: string, body: object, returnTo: string): Promise<PasswordCheckedResult> {
  const reply = await callProtectedApi(returnTo, path, { method: "POST", body }).catch(() => null)
  if (reply === null) {
    return FAILED
  }
  if ("reason" in reply) {
    return reply
  }
  return reply.response.ok
    ? { ok: true }
    : failure(reply)
}

function failure(reply: ApiReply<unknown>): PasswordCheckedResult {
  if (reply.status === 429) {
    return {
      ok: false,
      reason: "blocked",
      retryAfterSeconds: retryAfterOf(reply),
    }
  }
  const errors: Partial<Record<string, string>> = {}
  for (const error of reply.body?.errors ?? []) {
    if (error.field !== null) {
      errors[error.field] = copyForError(error)
    }
  }
  return Object.keys(errors).length > 0
    ? { ok: false, reason: "invalid", errors }
    : FAILED
}
