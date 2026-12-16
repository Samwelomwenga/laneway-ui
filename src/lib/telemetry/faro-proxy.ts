import { metrics } from "@opentelemetry/api"
import { REPORT_SOURCES } from "@/lib/telemetry/report-sources"
import { routePattern } from "@/lib/telemetry/route-pattern"
import { SERVER_SCOPE } from "@/lib/telemetry/server-log"

const MAX_BODY_BYTES = 64 * 1024
const PER_IP_PER_MINUTE = 10
const GLOBAL_PER_MINUTE = 60
const MINUTE_MS = 60_000
const FORWARD_TIMEOUT_MS = 5_000

const SHORT_TEXT = /^[\w@./+-]{1,64}$/
const SESSION_ID = /^[\w-]{1,64}$/
const ERROR_TYPE = /^[A-Z_$][\w$]{0,99}$/i
const FUNCTION_NAME = /^[\w$.<> [\]-]{1,200}$/
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/
const APP_CHUNK_PREFIX = "/_next/static/"

const CONTEXT_CHECKS: Record<string, (value: string) => boolean> = {
  source: value => (REPORT_SOURCES as readonly string[]).includes(value),
  digest: value => /^\w{1,64}$/.test(value),
  apiTraceId: value => /^[0-9a-f]{32}$/.test(value),
  status: value => /^5\d{2}$/.test(value),
}

const DROP_REASONS = [
  "ip_limit",
  "global_limit",
  "too_large",
  "bad_origin",
  "no_key",
  "unparseable",
  "no_app_frame",
  "no_session",
] as const

type DropReason = (typeof DROP_REASONS)[number]

type Json = Record<string, unknown>

export type BrowserErrorsOptions = {
  collectorUrl: string | undefined
  appKey: string | undefined
  version: string | undefined
  now?: () => number
}

function dropCounter() {
  return metrics.getMeter(SERVER_SCOPE).createCounter("laneway_ui_faro_dropped")
}

/** PromQL's `increase()` ignores a series' first sample, so a counter born at its first drop would hide that drop from the alert rule. */
export function zeroDropReasons(): void {
  const counter = dropCounter()
  for (const reason of DROP_REASONS) {
    counter.add(0, { reason })
  }
}

function countDrop(reason: DropReason): void {
  dropCounter().add(1, { reason })
}

function drop(reason: DropReason, status: number, headers?: HeadersInit): Response {
  countDrop(reason)
  return new Response(null, { status, headers })
}

function isJson(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function asObject(value: unknown): Json {
  return isJson(value)
    ? value
    : {}
}

function matching(value: unknown, pattern: RegExp): string | undefined {
  return typeof value === "string" && pattern.test(value)
    ? value
    : undefined
}

function positiveInteger(value: unknown): number | undefined {
  return Number.isInteger(value) && (value as number) > 0
    ? value as number
    : undefined
}

function withoutUndefined(json: Json): Json {
  return Object.fromEntries(Object.entries(json).filter(([, value]) => value !== undefined))
}

function shortTexts(source: unknown, keys: string[]): Json {
  const from = asObject(source)
  return withoutUndefined(Object.fromEntries(keys.map(key => [
    key,
    matching(from[key], SHORT_TEXT),
  ])))
}

function pagePattern(url: unknown): string {
  const parsed = typeof url === "string"
    ? URL.parse(url)
    : null
  return parsed === null
    ? "unmatched"
    : routePattern(parsed.pathname)
}

function appChunk(filename: unknown): string | undefined {
  const url = typeof filename === "string"
    ? URL.parse(filename)
    : null
  return url !== null && (url.protocol === "https:" || url.protocol === "http:") && url.pathname.startsWith(APP_CHUNK_PREFIX)
    ? `${url.origin}${url.pathname}`
    : undefined
}

function appFrames(stacktrace: unknown): Json[] {
  const frames = asObject(stacktrace).frames
  if (!Array.isArray(frames)) {
    return []
  }
  return frames.flatMap((frame: unknown) => {
    const from = asObject(frame)
    const filename = appChunk(from.filename)
    return filename === undefined
      ? []
      : [
          withoutUndefined({
            filename,
            function: matching(from.function, FUNCTION_NAME),
            lineno: positiveInteger(from.lineno),
            colno: positiveInteger(from.colno),
          }),
        ]
  })
}

function checkedContext(context: unknown): Json {
  return Object.fromEntries(Object.entries(asObject(context)).filter(([key, value]) =>
    typeof value === "string" && CONTEXT_CHECKS[key]?.(value) === true))
}

function rebuiltException(exception: Json): Json | undefined {
  const frames = appFrames(exception.stacktrace)
  if (frames.length === 0) {
    countDrop("no_app_frame")
    return undefined
  }
  return withoutUndefined({
    type: matching(exception.type, ERROR_TYPE) ?? "Error",
    value: typeof exception.value === "string"
      ? exception.value
      : "",
    timestamp: matching(exception.timestamp, ISO_TIME),
    stacktrace: { frames },
    context: checkedContext(exception.context),
  })
}

type ForwardedBatch = { body: Json, sessionId: string | undefined }

function rebuiltBatch(batch: Json, version: string | undefined): ForwardedBatch | undefined {
  const exceptions = (Array.isArray(batch.exceptions)
    ? batch.exceptions
    : [])
    .filter(isJson)
    .map(rebuiltException)
    .filter(exception => exception !== undefined)
  if (exceptions.length === 0) {
    return undefined
  }
  const meta = asObject(batch.meta)
  const sessionId = matching(asObject(meta.session).id, SESSION_ID)
  return {
    sessionId,
    body: {
      meta: withoutUndefined({
        sdk: shortTexts(meta.sdk, ["name", "version"]),
        app: withoutUndefined({
          ...shortTexts(meta.app, ["name", "environment"]),
          version,
        }),
        session: sessionId === undefined
          ? undefined
          : { id: sessionId },
        page: {
          url: pagePattern(asObject(meta.page).url),
        },
      }),
      exceptions,
    },
  }
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin")
  const host = request.headers.get("host")
  if (origin === null || host === null) {
    return false
  }
  return URL.parse(origin)?.host === host
}

async function cappedText(request: Request): Promise<string | undefined> {
  if (request.body === null) {
    return ""
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return undefined
  }
  const decoder = new TextDecoder()
  let text = ""
  let size = 0
  for await (const chunk of request.body) {
    size += chunk.byteLength
    if (size > MAX_BODY_BYTES) {
      return undefined
    }
    text += decoder.decode(chunk, { stream: true })
  }
  return text + decoder.decode()
}

function parsed(text: string): Json | undefined {
  try {
    const value: unknown = JSON.parse(text)
    return isJson(value)
      ? value
      : undefined
  }
  catch {
    return undefined
  }
}

function minuteLimiter(now: () => number) {
  let window = -1
  let total = 0
  const byIp = new Map<string, number>()

  return (ip: string): "ip_limit" | "global_limit" | undefined => {
    const current = Math.floor(now() / MINUTE_MS)
    if (current !== window) {
      window = current
      total = 0
      byIp.clear()
    }
    const fromIp = byIp.get(ip) ?? 0
    if (fromIp >= PER_IP_PER_MINUTE) {
      return "ip_limit"
    }
    if (total >= GLOBAL_PER_MINUTE) {
      return "global_limit"
    }
    byIp.set(ip, fromIp + 1)
    total++
    return undefined
  }
}

async function forwardBestEffort(url: string, body: Json, sessionId: string): Promise<void> {
  await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-faro-session-id": sessionId,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
  }).catch(() => undefined)
}

/** Rebuilds each Faro batch from an allowlist before it reaches the collector. `docs/security/logging-inventory.md` lists the fields. */
export function browserErrorsHandler({ collectorUrl, appKey, version, now = Date.now }: BrowserErrorsOptions): (request: Request) => Promise<Response> {
  const limit = minuteLimiter(now)

  return async (request) => {
    if (collectorUrl === undefined || appKey === undefined) {
      return drop("no_key", 204)
    }
    if (!isSameOrigin(request)) {
      return drop("bad_origin", 403)
    }
    const limited = limit(request.headers.get("cf-connecting-ip") ?? "unknown")
    if (limited !== undefined) {
      return drop(limited, 429, {
        "retry-after": String(MINUTE_MS / 1000),
      })
    }
    const text = await cappedText(request)
    if (text === undefined) {
      return drop("too_large", 413)
    }
    const batch = parsed(text)
    if (batch === undefined) {
      return drop("unparseable", 400)
    }
    const rebuilt = rebuiltBatch(batch, version)
    if (rebuilt === undefined) {
      return new Response(null, { status: 202 })
    }
    if (rebuilt.sessionId === undefined) {
      return drop("no_session", 400)
    }
    await forwardBestEffort(`${collectorUrl}/${encodeURIComponent(appKey)}`, rebuilt.body, rebuilt.sessionId)
    return new Response(null, { status: 202 })
  }
}
