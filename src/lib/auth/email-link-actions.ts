"use server"

import type { ApiReply } from "@/lib/api/client"
import type { LinkOutcome } from "@/lib/auth/link-outcome"
import { cookies, headers } from "next/headers"
import { callApi } from "@/lib/api/client"
import { relayApiCookies } from "@/lib/api/relay"
import { FALLBACK_ERROR_COPY, tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { linkOutcome } from "@/lib/auth/link-outcome"

const UNREACHABLE: LinkOutcome = { phase: "ready", errors: {}, formError: FALLBACK_ERROR_COPY }

export async function verifyEmail(token: string): Promise<LinkOutcome> {
  const reply = await post("/api/v1/auth/verify-email", { token })
  if (reply === null) {
    return UNREACHABLE
  }
  const outcome = outcomeOf(reply)
  if (outcome.phase === "done") {
    relayApiCookies(reply.response, await cookies())
  }
  return outcome
}

export async function resetPassword(token: string, newPassword: string): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/reset-password", { token, newPassword })
}

export async function confirmEmailChange(token: string): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/confirm-email-change", { token })
}

export async function undoEmailChange(token: string, recentPassword: string, newPassword: string): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/undo-email-change", { token, recentPassword, newPassword })
}

async function submitLink(path: string, body: Record<string, string>): Promise<LinkOutcome> {
  const reply = await post(path, body)
  return reply === null
    ? UNREACHABLE
    : outcomeOf(reply)
}

export type ResendResult = { sent: true } | { sent: false, error: string }

export async function resendVerification(email: string): Promise<ResendResult> {
  const reply = await post("/api/v1/auth/resend-verification", { email })
  if (reply?.status === 202) {
    return { sent: true }
  }
  if (reply?.status === 429 && reply.retryAfterSeconds !== null) {
    return {
      sent: false,
      error: tooManyRequestsCopy(reply.retryAfterSeconds),
    }
  }
  return { sent: false, error: FALLBACK_ERROR_COPY }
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
