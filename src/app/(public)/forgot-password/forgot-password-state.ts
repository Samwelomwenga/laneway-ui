import type { Attempt, EmailRequestState } from "@/lib/auth/form-state"

export type ForgotPasswordState = Attempt & { email: string, status: "idle" } | EmailRequestState
