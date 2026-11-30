"use server"

import type { ApiReply } from "@/lib/api/server-client"
import type { Attempt, TooManyRequests } from "@/lib/auth/form-state"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { relayApiCookies } from "@/lib/api/relay"
import { callApi } from "@/lib/api/server-client"
import { formString, tooManyRequestsOr } from "@/lib/auth/form-reply"
import { attemptOf } from "@/lib/auth/form-state"
import { safeReturnTo } from "@/lib/auth/return-to"

type Submitted = Attempt & { email: string }

export type SignInState
  = | Submitted & { status: "idle" | "incorrect" | "unverified" | "failed" }
    | Submitted & TooManyRequests
    | { status: "signedIn", returnTo: string }

/**
 * Redirects when the browser posted the form natively. With JavaScript running, the form sends
 * `navigation=client` and gets `signedIn` back, so the page can tell other tabs before it leaves.
 */
export async function signIn(previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = formString(formData, "email")
  const target = safeReturnTo(formString(formData, "returnTo"))

  const reply = await callApi("/api/v1/auth/sign-in", {
    method: "POST",
    body: {
      email,
      password: formString(formData, "password"),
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
  if (formString(formData, "navigation") === "client") {
    return { status: "signedIn", returnTo: target }
  }
  redirect(target)
}

function signInFailure(reply: ApiReply<unknown>) {
  switch (reply.status) {
    case 401:
      return { status: "incorrect" } as const
    case 403:
      return reply.body?.errors.some(error => error.code === "emailNotVerified")
        ? { status: "unverified" } as const
        : { status: "failed" } as const
    default:
      return tooManyRequestsOr(reply, "failed")
  }
}
