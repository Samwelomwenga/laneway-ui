/** One entry in the `errors` list of a laneway-api reply. */
export type ApiFieldError = {
  field: string | null
  code: string
  message: string
}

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

export class SessionEndedError extends Error {
  constructor() {
    super("The session ended")
    this.name = "SessionEndedError"
  }
}
