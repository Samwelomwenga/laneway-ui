import type { Attempt, TooManyRequests } from "@/lib/auth/form-state"

type Submitted = Attempt & { email: string }

export type SignInState
  = | Submitted & { status: "idle" | "incorrect" | "unverified" | "failed" }
    | Submitted & TooManyRequests
    | { status: "signedIn", returnTo: string }
