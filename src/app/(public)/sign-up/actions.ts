"use server"

import type { SignUpState, SignUpValues } from "@/app/(public)/sign-up/sign-up-state"
import type { ApiReply } from "@/lib/api/client"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { callApi } from "@/lib/api/client"
import { formString, tooManyRequestsOr } from "@/lib/auth/form-reply"
import { attemptOf } from "@/lib/auth/form-state"

/**
 * Redirects when the browser posted the form natively. With JavaScript running, the form sends
 * `navigation=client` and gets the email back, so the page can keep it for check your email.
 */
export async function signUp(previous: SignUpState, formData: FormData): Promise<SignUpState> {
  const incoming = await headers()
  const values: SignUpValues = {
    firstName: formString(formData, "firstName"),
    lastName: formString(formData, "lastName"),
    username: formString(formData, "username"),
    email: formString(formData, "email"),
  }

  const reply = await callApi("/api/v1/auth/sign-up", {
    method: "POST",
    body: {
      ...values,
      password: formString(formData, "password"),
      language: formString(formData, "language") || firstLanguage(incoming.get("accept-language")),
      timeZone: formString(formData, "timeZone") || "UTC",
    },
    incoming,
  })

  if (reply.status !== 202) {
    return {
      values,
      attempt: attemptOf(previous) + 1,
      ...signUpFailure(reply),
    }
  }

  if (formString(formData, "navigation") === "client") {
    return { status: "sent", email: values.email }
  }
  redirect("/check-your-email")
}

function signUpFailure(reply: ApiReply<unknown>) {
  const errors = (reply.body?.errors ?? []).map(({ field, code }) => ({ field, code }))
  if ((reply.status === 400 || reply.status === 409) && errors.length > 0) {
    return { status: "rejected", errors } as const
  }
  return tooManyRequestsOr(reply, "failed")
}

function firstLanguage(acceptLanguage: string | null): string {
  const [first = ""] = (acceptLanguage ?? "").split(",")
  const [tag = ""] = first.split(";")
  return tag.trim() || "en"
}
