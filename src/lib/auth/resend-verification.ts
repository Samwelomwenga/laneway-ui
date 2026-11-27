"use server"

import type { ResendState } from "@/lib/auth/form-state"
import { formString, sendEmailLink } from "@/lib/auth/form-reply"

export async function resendVerification(previous: ResendState, formData: FormData): Promise<ResendState> {
  return sendEmailLink("/api/v1/auth/resend-verification", formString(formData, "resendTo"), previous)
}
