export type Attempt = { attempt: number }

export type TooManyRequests = { status: "tooManyRequests", retryAfterSeconds: number }

export type EmailLinkReply = { status: "sent" | "failed" } | TooManyRequests

export type EmailRequestState = Attempt & { email: string } & EmailLinkReply

export type FormState = { status: string } & Partial<Attempt>

export function attemptOf(state: FormState): number {
  return state.attempt ?? 0
}
