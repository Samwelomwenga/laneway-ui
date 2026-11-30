import type { ApiReply } from "@/lib/api/server-client"
import type { EmailLinkReply } from "@/lib/auth/form-state"
import { headers } from "next/headers"
import { callApi } from "@/lib/api/server-client"
import "server-only"

const DEFAULT_RETRY_AFTER_SECONDS = 60

export function retryAfterOf(reply: ApiReply<unknown>): number {
  return reply.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS
}

export function tooManyRequestsOr<Status extends string>(reply: ApiReply<unknown>, status: Status) {
  return reply.status === 429
    ? {
        status: "tooManyRequests",
        retryAfterSeconds: retryAfterOf(reply),
      } as const
    : { status }
}

export function formString(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string"
    ? value
    : ""
}

export async function sendEmailLink(path: string, email: string): Promise<EmailLinkReply> {
  try {
    const reply = await callApi(path, {
      method: "POST",
      body: { email },
      incoming: await headers(),
    })
    return reply.status === 202
      ? { status: "sent" }
      : tooManyRequestsOr(reply, "failed")
  }
  catch {
    return { status: "failed" }
  }
}
