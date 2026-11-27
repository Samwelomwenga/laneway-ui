"use server"

import type { SignInState } from "@/app/(public)/sign-in/sign-in-state"
import type { ApiReply } from "@/lib/api/client"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { callApi } from "@/lib/api/client"
import { relayApiCookies } from "@/lib/api/relay"
import { formString, tooManyRequestsOr } from "@/lib/auth/form-reply"
import { attemptOf } from "@/lib/auth/form-state"
import { safeReturnTo } from "@/lib/auth/return-to"

/**
 * Redirects when the browser posted the form natively. With JavaScript running, the form sends
 * `navigation=client` and gets `signedIn` back, so the page can tell other tabs before it leaves.
 */
export async function signIn(previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = formString(formData, "email")
  const returnTo = safeReturnTo(formString(formData, "returnTo"))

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
    return { status: "signedIn", returnTo }
  }
  redirect(returnTo)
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
