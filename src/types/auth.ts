import type { SignOutReason } from "@/lib/auth/broadcast"
import type { FieldErrors } from "@/lib/auth/link-outcome"

type TooManyRequests = { status: "tooManyRequests", retryAfterSeconds: number }

export type EmailLinkReply = { status: "sent" | "failed" } | TooManyRequests

export type LinkOutcome
  = | { phase: "dead" }
    | { phase: "taken" }
    | { phase: "ready", errors: FieldErrors, formError?: string }

export type SignInNoticeCopy = {
  reason: SignOutReason
  title: string
  body: string
}

type EndedSession = { id: string, device: string }

export type EndedSessions = { known: true, sessions: EndedSession[] } | { known: false }

export type FormClosers = {
  onDone: (ended: EndedSessions) => void
  onCancel: () => void
  onChangedElsewhere: (copy: string) => void
}

export type GoogleReturn = { linked: boolean, confirmed: boolean, undone: boolean, error: string | null }

export type ProofKind = "password" | "google"

export type GoogleConfirmedAction = "addPassword" | "changeEmail" | "leave" | "export"

export type PasswordCheckedFailure
  = | { reason: "invalid", errors: Partial<Record<string, string>> }
    | { reason: "blocked", retryAfterSeconds: number }
    | { reason: "refused", message: string }
    | { reason: "failed" }
