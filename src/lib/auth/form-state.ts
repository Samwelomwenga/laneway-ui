export type Attempt = { attempt: number }

export type TooManyRequests = { status: "tooManyRequests", retryAfterSeconds: number }

export type EmailRequestState = Attempt & { email: string } & ({ status: "sent" | "failed" } | TooManyRequests)

export type ResendState = { status: "idle" } | EmailRequestState

export type FormState = { status: string } & Partial<Attempt>

export function attemptOf(state: FormState): number {
  return state.attempt ?? 0
}
