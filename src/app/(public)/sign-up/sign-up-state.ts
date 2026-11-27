import type { ApiError } from "@/lib/auth/error-copy"
import type { Attempt, TooManyRequests } from "@/lib/auth/form-state"

export type SignUpValues = {
  firstName: string
  lastName: string
  username: string
  email: string
}

type Submitted = Attempt & { values: SignUpValues }

export type SignUpState
  = | Attempt & { status: "idle" }
    | Submitted & { status: "failed" }
    | Submitted & { status: "rejected", errors: Pick<ApiError, "field" | "code">[] }
    | Submitted & TooManyRequests
    | { status: "sent", email: string }
