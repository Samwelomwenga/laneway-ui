type Attempt = { email: string, attempt: number }

type TooManyRequests = Attempt & { status: "tooManyRequests", retryAfterSeconds: number }

export type SignInState
  = | Attempt & { status: "idle" | "incorrect" | "unverified" | "failed" }
    | TooManyRequests
    | { status: "signedIn", returnTo: string }

export type ResendState
  = | { status: "idle" }
    | Attempt & { status: "sent" | "failed" }
    | TooManyRequests

export function attemptOf(state: SignInState | ResendState): number {
  return "attempt" in state
    ? state.attempt
    : 0
}
