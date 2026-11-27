import type { ApiReply } from "@/lib/api/client"
import type { EmailRequestState, FormState } from "@/lib/auth/form-state"
import { headers } from "next/headers"
import { callApi } from "@/lib/api/client"
import { attemptOf } from "@/lib/auth/form-state"
import "server-only"

const DEFAULT_RETRY_AFTER_SECONDS = 60

export function tooManyRequestsOr<Status extends string>(reply: ApiReply<unknown>, status: Status) {
  return reply.status === 429
    ? { status: "tooManyRequests", retryAfterSeconds: reply.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS } as const
    : { status }
}

export function formString(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string"
    ? value
    : ""
}

export async function sendEmailLink(path: string, email: string, previous: FormState): Promise<EmailRequestState> {
  const reply = await callApi(path, {
    method: "POST",
    body: { email },
    incoming: await headers(),
  })
  return {
    email,
    attempt: attemptOf(previous) + 1,
    ...(reply.status === 202
      ? { status: "sent" } as const
      : tooManyRequestsOr(reply, "failed")),
  }
}
