import type { ApiFieldError } from "@/types/api/errors"
import type { PagedResponse, Pagination } from "@/types/api/paging"
import type { TermsNotAccepted } from "@/types/api/terms"
import { ApiError, NetworkError, SessionEndedError } from "@/lib/api/errors"
import { endBrowserSession } from "@/lib/auth/browser-state"
import { closeTermsGate } from "@/lib/auth/terms-gate"

const API_V1 = "/api/v1"

const REFRESH_LOCK = "lnw:refresh"

/** Survives sign-out. It holds only the time a refresh, password sign-in, verification, or Google sign-up last set the cookies, and tabs read it to skip a refresh they don't need. */
const COOKIES_SET_AT_KEY = "lnw:refreshed-at"

const SUPERSEDED_WAIT_MS = 500

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"

type Params = Readonly<Record<string, string | number | boolean | undefined>>

export type RequestOptions = {
  params?: Params
  signal?: AbortSignal
  headers?: HeadersInit
  /** False for calls where a 401 is an answer, not an expired access token. */
  refresh?: boolean
}

/** laneway-api wraps every JSON reply in this. */
type ApiEnvelope<T> = {
  success: boolean
  message: string
  data: T | null
  statusCode: number
  errors: ApiFieldError[] | null
  traceId?: string | null
  pagination?: Pagination
}

type ReadBody<T> = (envelope: ApiEnvelope<unknown> | null) => T

type Prepared = {
  url: string
  init: RequestInit
}

function prepare(method: Method, path: string, body: unknown, { params, signal, headers }: RequestOptions): Prepared {
  const outgoing = new Headers(headers)
  outgoing.set("accept", "application/json")
  outgoing.set("x-laneway-csrf", "1")
  if (body !== undefined && !(body instanceof FormData)) {
    outgoing.set("content-type", "application/json")
  }
  return {
    url: `${API_V1}${path}${queryString(params)}`,
    init: {
      method,
      headers: outgoing,
      body: encodeBody(body),
      signal,
    },
  }
}

/** The browser writes a `FormData` body's content type itself, because it holds the multipart boundary. */
function encodeBody(body: unknown): BodyInit | undefined {
  return body === undefined || body instanceof FormData
    ? body
    : JSON.stringify(body)
}

function queryString(params: Params | undefined): string {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(params ?? {})) {
    if (value !== undefined) {
      search.set(name, String(value))
    }
  }
  const query = search.toString()
  return query === ""
    ? ""
    : `?${query}`
}

async function send(prepared: Prepared): Promise<Response> {
  try {
    return await fetch(prepared.url, prepared.init)
  }
  catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new NetworkError(error)
  }
}

async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T> | null> {
  if (!response.headers.get("content-type")?.includes("json")) {
    return null
  }
  return await response.json() as ApiEnvelope<T>
}

function readRetryAfter(response: Response): number | null {
  if (response.status !== 429 && response.status !== 503) {
    return null
  }
  const seconds = Number(response.headers.get("retry-after"))
  return Number.isInteger(seconds) && seconds >= 0
    ? seconds
    : null
}

function toApiError(response: Response, envelope: ApiEnvelope<unknown> | null): ApiError {
  return new ApiError({
    status: response.status,
    message: envelope?.message ?? response.statusText,
    errors: envelope?.errors ?? [],
    traceId: envelope?.traceId ?? null,
    retryAfterSeconds: readRetryAfter(response),
  })
}

function readData<T>(envelope: ApiEnvelope<unknown> | null): T {
  return envelope?.data as T
}

function readPage<T>(envelope: ApiEnvelope<unknown> | null): PagedResponse<T> {
  if (envelope?.pagination === undefined) {
    throw new Error("laneway-api sent a list with no pagination")
  }
  return {
    data: envelope.data as T[],
    pagination: envelope.pagination,
  }
}

async function throwIfRefused(response: Response): Promise<void> {
  if (response.ok) {
    return
  }
  const envelope = await readEnvelope<unknown>(response).catch(() => null)
  const error = toApiError(response, envelope)
  if (error.hasCode("termsNotAccepted")) {
    closeTermsGate(readData<TermsNotAccepted>(envelope))
  }
  throw error
}

async function unwrap<T>(response: Response, readBody: ReadBody<T>): Promise<T> {
  if (response.status === 204) {
    return undefined as T
  }
  return readBody(await readEnvelope(response))
}

type RefreshOutcome = "refreshed" | "superseded"

let pendingRefresh: Promise<RefreshOutcome> | null = null

function cookiesSetAt(): number {
  return Number(localStorage.getItem(COOKIES_SET_AT_KEY) ?? 0)
}

function rememberCookiesSet(): void {
  localStorage.setItem(COOKIES_SET_AT_KEY, String(Date.now()))
}

function throwSessionEnded(reason: "signed-out" | "ended"): never {
  endBrowserSession(reason)
  throw new SessionEndedError()
}

async function postRefresh(sentAt: number): Promise<RefreshOutcome> {
  if (cookiesSetAt() > sentAt) {
    return "refreshed"
  }
  try {
    await request("POST", "/auth/refresh", undefined, { refresh: false })
  }
  catch (error) {
    if (error instanceof ApiError && error.status === 409 && error.hasCode("refreshSuperseded")) {
      return "superseded"
    }
    if (error instanceof ApiError && error.status === 401) {
      throwSessionEnded(error.hasCode("missingRefreshCookie")
        ? "signed-out"
        : "ended")
    }
    throw error
  }
  rememberCookiesSet()
  return "refreshed"
}

async function refreshSession(sentAt: number): Promise<RefreshOutcome> {
  pendingRefresh ??= navigator.locks
    .request(REFRESH_LOCK, async () => postRefresh(sentAt))
    .finally(() => {
      pendingRefresh = null
    })
  return pendingRefresh
}

async function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function exchange(method: Method, path: string, body: unknown, options: RequestOptions = {}): Promise<Response> {
  const prepared = prepare(method, path, body, options)
  const sentAt = Date.now()
  const response = await send(prepared)
  if (response.status !== 401 || options.refresh === false) {
    await throwIfRefused(response)
    return response
  }
  if (await refreshSession(sentAt) === "superseded") {
    await wait(SUPERSEDED_WAIT_MS)
  }
  const retry = await send(prepared)
  if (retry.status === 401) {
    throwSessionEnded("ended")
  }
  await throwIfRefused(retry)
  return retry
}

async function request<T>(method: Method, path: string, body: unknown, options?: RequestOptions, readBody: ReadBody<T> = readData): Promise<T> {
  return unwrap(await exchange(method, path, body, options), readBody)
}

/**
 * For calls that sign in. laneway-api ends the browser's old session on them, so the reply to a refresh
 * running at the same time would clear or overwrite the new cookies. On a 202 laneway-api set no cookies,
 * so `signedIn` is false.
 */
async function startSession(path: string, body: unknown): Promise<{ signedIn: boolean }> {
  return navigator.locks.request(REFRESH_LOCK, async () => {
    const response = await exchange("POST", path, body, { refresh: false })
    const signedIn = response.status !== 202
    if (signedIn) {
      rememberCookiesSet()
    }
    return { signedIn }
  })
}

export const apiClient = {
  get: async <T>(path: string, options?: RequestOptions) => request<T>("GET", path, undefined, options),
  getPage: async <T>(path: string, options?: RequestOptions) => request("GET", path, undefined, options, readPage<T>),
  post: async <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("POST", path, body, options),
  startSession,
  refreshSession: async () => refreshSession(Date.now()),
  postUnread: async (path: string, body?: unknown, options?: RequestOptions) => exchange("POST", path, body, options),
  put: async <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("PUT", path, body, options),
  patch: async <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("PATCH", path, body, options),
  delete: async <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("DELETE", path, body, options),
}
