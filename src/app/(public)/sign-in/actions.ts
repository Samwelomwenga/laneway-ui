"use server"

import type { ResendState, SignInState } from "@/app/(public)/sign-in/sign-in-state"
import type { ApiReply } from "@/lib/api/client"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { attemptOf } from "@/app/(public)/sign-in/sign-in-state"
import { callApi } from "@/lib/api/client"
import { relayApiCookies } from "@/lib/api/relay"
import { safeReturnTo } from "@/lib/auth/return-to"

const DEFAULT_RETRY_AFTER_SECONDS = 60

/**
 * Redirects when the browser posted the form natively. With JavaScript running, the form sends
 * `navigation=client` and gets `signedIn` back, so the page can tell other tabs before it leaves.
 */
export async function signIn(previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = field(formData, "email")
  const returnTo = safeReturnTo(field(formData, "returnTo"))

  const reply = await callApi("/api/v1/auth/sign-in", {
    method: "POST",
    body: {
      email,
      password: field(formData, "password"),
    },
    incoming: await headers(),
  })

  if (reply.status !== 200) {
    return {
      email,
      attempt: attemptOf(previous) + 1,
      ...signInFailure(reply),
    }
  }

  relayApiCookies(reply.response, await cookies())
  if (field(formData, "navigation") === "client") {
    return { status: "signedIn", returnTo }
  }
  redirect(returnTo)
}

export async function resendVerification(previous: ResendState, formData: FormData): Promise<ResendState> {
  const email = field(formData, "resendTo")
  const reply = await callApi("/api/v1/auth/resend-verification", {
    method: "POST",
    body: { email },
    incoming: await headers(),
  })
  return {
    email,
    attempt: attemptOf(previous) + 1,
    ...resendOutcome(reply),
  }
}

function signInFailure(reply: ApiReply<unknown>) {
  if (reply.status === 401) {
    return { status: "incorrect" } as const
  }
  if (reply.status === 403 && reply.body?.errors.some(error => error.code === "emailNotVerified")) {
    return { status: "unverified" } as const
  }
  return tooManyRequestsOr(reply, "failed")
}

function resendOutcome(reply: ApiReply<unknown>) {
  return reply.status === 202
    ? { status: "sent" } as const
    : tooManyRequestsOr(reply, "failed")
}

function tooManyRequestsOr<Status extends string>(reply: ApiReply<unknown>, status: Status) {
  return reply.status === 429
    ? { status: "tooManyRequests", retryAfterSeconds: reply.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS } as const
    : { status }
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string"
    ? value
    : ""
}
