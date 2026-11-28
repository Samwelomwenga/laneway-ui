"use server"

import type { Attempt, EmailRequestState } from "@/lib/auth/form-state"
import { formString, sendEmailLink } from "@/lib/auth/form-reply"
import { attemptOf } from "@/lib/auth/form-state"

export type ForgotPasswordState = Attempt & { email: string, status: "idle" } | EmailRequestState

export async function requestPasswordReset(previous: ForgotPasswordState, formData: FormData): Promise<ForgotPasswordState> {
  const email = formString(formData, "email")
  return {
    email,
    attempt: attemptOf(previous) + 1,
    ...await sendEmailLink("/api/v1/auth/forgot-password", email),
  }
}
