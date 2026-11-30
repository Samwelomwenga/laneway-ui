"use server"

import type { ApiReply } from "@/lib/api/client"
import type { NotAuthenticated } from "@/lib/auth/not-authenticated"
import { refresh } from "next/cache"
import { cookies } from "next/headers"
import { relayApiCookies } from "@/lib/api/relay"
import { copyForError, lastAdminCopy } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-reply"
import { callProtectedApi } from "@/lib/auth/session"

export type PasswordCheckedResult
  = | { ok: true }
    | { ok: false, reason: "invalid", errors: Partial<Record<string, string>> }
    | { ok: false, reason: "blocked", retryAfterSeconds: number }
    | { ok: false, reason: "refused", message: string }
    | { ok: false, reason: "failed" }
    | NotAuthenticated

export type SessionsResult = { ok: true } | { ok: false, reason: "failed" } | NotAuthenticated

const FAILED = { ok: false, reason: "failed" } as const

const SESSION_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

type EmailChange = { password: string, newEmail: string }

type PasswordChange = { currentPassword: string, newPassword: string }

type Leaving = { password: string }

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

/** Deletes the user and clears this device's cookies. */
export async function leaveLaneway(leaving: Leaving, returnTo: string): Promise<PasswordCheckedResult> {
  return postPasswordChecked("/api/v1/auth/delete-user", leaving, returnTo)
}

async function postPasswordChecked(path: string, body: object, returnTo: string): Promise<PasswordCheckedResult> {
  const reply = await callProtectedApi(returnTo, path, { method: "POST", body }).catch(() => null)
  if (reply === null) {
    return FAILED
  }
  if ("reason" in reply) {
    return reply
  }
  if (!reply.response.ok) {
    return failure(reply)
  }
  relayApiCookies(reply.response, await cookies())
  return { ok: true }
}

function failure(reply: ApiReply<unknown>): PasswordCheckedResult {
  if (reply.status === 429) {
    return {
      ok: false,
      reason: "blocked",
      retryAfterSeconds: retryAfterOf(reply),
    }
  }
  const apiErrors = reply.body?.errors ?? []
  const soleAdminOf = apiErrors.filter(error => error.code === "lastAdmin").flatMap(error => quotedName(error.message) ?? [])
  if (soleAdminOf.length > 0) {
    return {
      ok: false,
      reason: "refused",
      message: lastAdminCopy(soleAdminOf),
    }
  }
  const errors: Partial<Record<string, string>> = {}
  for (const error of apiErrors) {
    if (error.field !== null) {
      errors[error.field] = copyForError(error)
    }
  }
  return Object.keys(errors).length > 0
    ? { ok: false, reason: "invalid", errors }
    : FAILED
}

/** laneway-api names the place only inside its message, as `the board 'Roadmap'`. */
function quotedName(message: string): string | null {
  const first = message.indexOf("'")
  const last = message.lastIndexOf("'")
  return last > first
    ? message.slice(first + 1, last)
    : null
}

/** Ending this device's session clears its cookies. Any other session leaves them alone. */
export async function endSession(sessionId: string, returnTo: string): Promise<SessionsResult> {
  if (!SESSION_ID.test(sessionId)) {
    return FAILED
  }
  return postEndingSessions(`/api/v1/auth/sessions/${sessionId}/sign-out`, returnTo)
}

export async function signOutEverywhere(returnTo: string): Promise<SessionsResult> {
  return postEndingSessions("/api/v1/auth/sign-out-everywhere", returnTo)
}

async function postEndingSessions(path: string, returnTo: string): Promise<SessionsResult> {
  const reply = await callProtectedApi(returnTo, path, { method: "POST" }).catch(() => null)
  if (reply === null) {
    return FAILED
  }
  if ("reason" in reply) {
    return reply
  }
  if (!reply.response.ok) {
    return FAILED
  }
  relayApiCookies(reply.response, await cookies())
  return { ok: true }
}
