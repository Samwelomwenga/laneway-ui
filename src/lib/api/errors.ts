import type { ApiFieldError } from "@/types/api/errors"

type ApiErrorFields = {
  status: number
  message: string
  errors: ApiFieldError[]
  traceId: string | null
  retryAfterSeconds: number | null
}

/** A non-2xx reply. `message` is laneway-api's, not UI copy. */
export class ApiError extends Error {
  readonly status: number
  readonly errors: ApiFieldError[]
  readonly traceId: string | null
  readonly retryAfterSeconds: number | null

  constructor({ status, message, errors, traceId, retryAfterSeconds }: ApiErrorFields) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.errors = errors
    this.traceId = traceId
    this.retryAfterSeconds = retryAfterSeconds
  }

  hasCode(code: string): boolean {
    return this.errors.some(error => error.code === code)
  }
}

/** `fetch` rejected before any reply. Browsers word the `TypeError` differently, so nothing reads it. */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super("Couldn't reach laneway-api", { cause })
    this.name = "NetworkError"
  }
}

/** The connection broke after laneway-api started sending the zip, so the start counted. */
export class ExportDroppedError extends Error {
  constructor(cause: unknown) {
    super("The data export stopped before its last byte", { cause })
    this.name = "ExportDroppedError"
  }
}

/** laneway-api answers 404 for something missing and 403 for something the user can't reach. */
export function isMissingOrHidden(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 403)
}

export function isGone(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 404
}

export function isStaleTerms(error: unknown): boolean {
  return error instanceof ApiError && error.hasCode("staleTerms")
}

export function isReplacedGoogleSignUp(error: Error | null): boolean {
  return error instanceof ApiError && error.hasCode("googleSignUpReplaced")
}

/** laneway-api refused a request sent without a password, because the user has one. */
export function needsPassword(error: Error): boolean {
  return error instanceof ApiError && error.errors.some(({ field, code }) => field === "password" && code === "required")
}

export class SessionEndedError extends Error {
  constructor() {
    super("The session ended")
    this.name = "SessionEndedError"
  }
}
