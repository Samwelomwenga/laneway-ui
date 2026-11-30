"use server"

import type { ApiReply } from "@/lib/api/server-client"
import type { EmailLinkReply } from "@/lib/auth/form-state"
import type { LinkOutcome } from "@/lib/auth/link-outcome"
import { cookies, headers } from "next/headers"
import { relayApiCookies } from "@/lib/api/relay"
import { callApi } from "@/lib/api/server-client"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { formString, sendEmailLink } from "@/lib/auth/form-reply"
import { linkOutcome } from "@/lib/auth/link-outcome"

const UNREACHABLE: LinkOutcome = { phase: "ready", errors: {}, formError: FALLBACK_ERROR_COPY }

export async function verifyEmail(form: FormData): Promise<LinkOutcome> {
  const reply = await post("/api/v1/auth/verify-email", {
    token: formString(form, "token"),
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
    token: formString(form, "token"),
    newPassword: formString(form, "newPassword"),
  })
}

export async function confirmEmailChange(form: FormData): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/confirm-email-change", {
    token: formString(form, "token"),
  })
}

export async function undoEmailChange(form: FormData): Promise<LinkOutcome> {
  return submitLink("/api/v1/auth/undo-email-change", {
    token: formString(form, "token"),
    recentPassword: formString(form, "recentPassword"),
    newPassword: formString(form, "newPassword"),
  })
}

export async function resendVerification(email: string): Promise<EmailLinkReply> {
  return sendEmailLink("/api/v1/auth/resend-verification", email)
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
