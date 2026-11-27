"use server"

import type { ForgotPasswordState } from "@/app/(public)/forgot-password/forgot-password-state"
import { formString, sendEmailLink } from "@/lib/auth/form-reply"

export async function requestPasswordReset(previous: ForgotPasswordState, formData: FormData): Promise<ForgotPasswordState> {
  return sendEmailLink("/api/v1/auth/forgot-password", formString(formData, "email"), previous)
}
