import { ApiError } from "@/lib/api/errors"

const DEFAULT_RETRY_AFTER_SECONDS = 60

type TooManyRequests = { status: "tooManyRequests", retryAfterSeconds: number }

export type EmailLinkReply = { status: "sent" | "failed" } | TooManyRequests

export function retryAfterOf(error: ApiError): number {
  return error.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS
}

export function tooManyRequestsOr<Status extends string>(error: Error, status: Status) {
  return error instanceof ApiError && error.status === 429
    ? {
        status: "tooManyRequests",
        retryAfterSeconds: retryAfterOf(error),
      } as const
    : { status }
}

export function emailLinkFailure(error: Error): Exclude<EmailLinkReply, { status: "sent" }> {
  return tooManyRequestsOr(error, "failed")
}
