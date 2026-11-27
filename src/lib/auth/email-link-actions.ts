"use server"

import type { ApiReply } from "@/lib/api/client"
import type { LinkOutcome } from "@/lib/auth/link-outcome"
import { cookies, headers } from "next/headers"
import { callApi } from "@/lib/api/client"
import { relayApiCookies } from "@/lib/api/relay"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { linkOutcome } from "@/lib/auth/link-outcome"

const UNREACHABLE: LinkOutcome = { phase: "ready", errors: {}, formError: FALLBACK_ERROR_COPY }

export async function verifyEmail(form: FormData): Promise<LinkOutcome> {
  const reply = await post("/api/v1/auth/verify-email", {
    token: field(form, "token"),
  })
  if (reply === null) {
    return UNREACHABLE
  }
  const outcome = outcomeOf(reply)
  if (outcome.phase === "done") {
    relayApiCookies(reply.response, await cookies())
  }
  return outcome
}

export async function resetPassword(form: FormData): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/reset-password", {
    token: field(form, "token"),
    newPassword: field(form, "newPassword"),
  })
}

export async function confirmEmailChange(form: FormData): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/confirm-email-change", {
    token: field(form, "token"),
  })
}

export async function undoEmailChange(form: FormData): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/undo-email-change", {
    token: field(form, "token"),
    recentPassword: field(form, "recentPassword"),
    newPassword: field(form, "newPassword"),
  })
}

export type ResendState = { step: "asking", error?: string } | { step: "sent" }

export async function resendVerification(_previous: ResendState, form: FormData): Promise<ResendState> {
  const reply = await post("/api/v1/auth/resend-verification", {
    email: field(form, "email"),
  })
  if (reply?.status === 202) {
    return { step: "sent" }
  }
  if (reply?.status === 429 && reply.retryAfterSeconds !== null) {
    return {
      step: "asking",
      error: tooManyRequestsCopy(reply.retryAfterSeconds),
    }
  }
  return { step: "asking", error: FALLBACK_ERROR_COPY }
}

function field(form: FormData, name: string): string {
  const value = form.get(name)
  return typeof value === "string"
    ? value
    : ""
}

async function submitLink(path: string, body: Record<string, string>): Promise<LinkOutcome> {
  const reply = await post(path, body)
  return reply === null
    ? UNREACHABLE
    : outcomeOf(reply)
}

async function post(path: string, body: Record<string, string>): Promise<ApiReply<unknown> | null> {
  try {
    return await callApi(path, { method: "POST", body, incoming: await headers() })
  }
  catch {
    return null
  }
}

function outcomeOf(reply: ApiReply<unknown>): LinkOutcome {
  return linkOutcome({ status: reply.status, errors: reply.body?.errors ?? [] })
}
