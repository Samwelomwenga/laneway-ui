// @vitest-environment node
import type { TelemetryPipeline } from "@/types/telemetry"
import { InMemoryLogRecordExporter } from "@opentelemetry/sdk-logs"
import { AggregationTemporality, DataPointType, InMemoryMetricExporter } from "@opentelemetry/sdk-metrics"
import { InMemorySpanExporter } from "@opentelemetry/sdk-trace"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { browserErrorsHandler, zeroDropReasons } from "@/lib/telemetry/faro-proxy"
import { startTelemetry } from "@/lib/telemetry/pipeline"
import { LoggingInventory } from "@/test/logging-inventory"

const COLLECTOR = "https://faro-collector.test/collect"
const APP_KEY = "app-key-1"
const ORIGIN = "https://laneway.test"
const API_TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736"

const PLANTED = {
  pathId: "planted-path-id-93b4",
  query: "planted-query-7c1e",
  fragment: "planted-link-token-5d2a",
  userAgent: "planted-user-agent-2a8c",
  email: "planted.person@example.com",
  ip: "203.0.113.77",
  frameQuery: "planted-frame-query-61fe",
}

const fetchMock = vi.fn<typeof fetch>()
const metrics = new InMemoryMetricExporter(AggregationTemporality.DELTA)
let pipeline: TelemetryPipeline
let now = 0

beforeAll(() => {
  pipeline = startTelemetry({
    logs: new InMemoryLogRecordExporter(),
    spans: new InMemorySpanExporter(),
    metrics,
  }, { version: undefined })
})

beforeEach(async () => {
  await pipeline.flush()
  metrics.reset()
  vi.stubGlobal("fetch", fetchMock)
  fetchMock.mockResolvedValue(new Response(null, { status: 202 }))
  now = 1_000_000
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

afterAll(async () => {
  await pipeline.shutdown()
})

function handler(options: { appKey?: string } = {}) {
  return browserErrorsHandler({
    collectorUrl: COLLECTOR,
    appKey: "appKey" in options
      ? options.appKey
      : APP_KEY,
    version: "1.2.3",
    now: () => now,
  })
}

function appException(overrides: Record<string, unknown> = {}) {
  return {
    type: "TypeError",
    value: "Cannot read properties of undefined (reading 'title')",
    timestamp: "2026-12-16T10:00:00.000Z",
    stacktrace: {
      frames: [
        {
          filename: `${ORIGIN}/_next/static/chunks/app-board.js?v=${PLANTED.frameQuery}#x`,
          function: "BoardColumn",
          lineno: 1,
          colno: 2345,
        },
        {
          filename: "chrome-extension://abcdef/content.js",
          function: "inject",
          lineno: 3,
          colno: 4,
        },
      ],
    },
    context: {
      source: "api",
      status: "503",
      apiTraceId: API_TRACE_ID,
      digest: "2048315977",
      email: PLANTED.email,
    },
    ...overrides,
  }
}

function extensionException() {
  return {
    type: "Error",
    value: "extension broke",
    timestamp: "2026-12-16T10:00:00.000Z",
    stacktrace: {
      frames: [
        {
          filename: "chrome-extension://abcdef/content.js",
          function: "inject",
          lineno: 3,
          colno: 4,
        },
      ],
    },
  }
}

function batch(overrides: Record<string, unknown> = {}) {
  return {
    meta: {
      sdk: {
        name: "@grafana/faro-web-sdk",
        version: "2.16.1",
        integrations: [
          { name: "x", version: "1" },
        ],
      },
      app: { name: "laneway-ui", version: "9.9.9-from-the-browser", environment: "production" },
      session: {
        id: "s3ssion1d",
        attributes: { isSampled: "true" },
      },
      page: { url: `${ORIGIN}/w/${PLANTED.pathId}/b/b1?q=${PLANTED.query}#token=${PLANTED.fragment}`, id: "page-1" },
      browser: { name: "Chrome", userAgent: PLANTED.userAgent },
      user: { email: PLANTED.email, id: "u1" },
      view: { name: "default" },
    },
    exceptions: [
      appException(),
    ],
    logs: [
      { message: PLANTED.email, level: "info" },
    ],
    measurements: [
      {
        type: "web-vitals",
        values: { lcp: 1 },
      },
    ],
    events: [
      {
        name: "click",
        attributes: { href: PLANTED.query },
      },
    ],
    traces: { resourceSpans: [] },
    ...overrides,
  }
}

function post(body: unknown, headers: Record<string, string> = {}) {
  const text = typeof body === "string"
    ? body
    : JSON.stringify(body)
  return new Request(`${ORIGIN}/api/browser-errors`, {
    method: "POST",
    headers: {
      "host": "laneway.test",
      "origin": ORIGIN,
      "content-type": "application/json",
      "user-agent": PLANTED.userAgent,
      "cf-connecting-ip": PLANTED.ip,
      "x-forwarded-for": PLANTED.ip,
      ...headers,
    },
    body: text,
  })
}

function forwarded(): { url: string, headers: Headers, body: Record<string, unknown> } {
  expect(fetchMock).toHaveBeenCalledOnce()
  const [url, init] = fetchMock.mock.calls[0] ?? []
  return {
    url: String(url),
    headers: new Headers(init?.headers),
    body: JSON.parse(String(init?.body)) as Record<string, unknown>,
  }
}

async function counted() {
  await pipeline.flush()
  return metrics.getMetrics()
    .flatMap(resource => resource.scopeMetrics)
    .filter(scope => scope.scope.name.startsWith("Laneway."))
    .flatMap(scope => scope.metrics)
    .flatMap(metric => metric.dataPointType === DataPointType.SUM
      ? metric.dataPoints.map(point => ({
          name: metric.descriptor.name,
          tags: point.attributes,
          value: point.value,
        }))
      : [])
}

async function droppedReasons(): Promise<string[]> {
  return (await counted())
    .filter(counter => counter.name === "laneway_ui_faro_dropped")
    .flatMap(counter => Array.from({ length: counter.value }, () => String(counter.tags.reason)))
}

function paths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(item => paths(item, `${prefix}[]`))
  }
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, child]) => paths(child, prefix === ""
      ? key
      : `${prefix}.${key}`))
  }
  return [prefix]
}

describe("a batch the route forwards", () => {
  it("goes to the collector under the app key, rebuilt from the allowlist", async () => {
    const response = await handler()(post(batch({
      exceptions: [
        appException(),
        extensionException(),
      ],
    })))

    expect(response.status).toBe(202)
    const { url, body } = forwarded()
    expect(url).toBe(`${COLLECTOR}/${APP_KEY}`)
    expect(body).toEqual({
      meta: {
        sdk: { name: "@grafana/faro-web-sdk", version: "2.16.1" },
        app: { name: "laneway-ui", version: "1.2.3", environment: "production" },
        session: { id: "s3ssion1d" },
        page: { url: "/w/[workspaceId]/b/[boardId]" },
      },
      exceptions: [
        {
          type: "TypeError",
          value: "Cannot read properties of undefined (reading 'title')",
          timestamp: "2026-12-16T10:00:00.000Z",
          stacktrace: {
            frames: [
              {
                filename: `${ORIGIN}/_next/static/chunks/app-board.js`,
                function: "BoardColumn",
                lineno: 1,
                colno: 2345,
              },
            ],
          },
          context: {
            source: "api",
            status: "503",
            apiTraceId: API_TRACE_ID,
            digest: "2048315977",
          },
        },
      ],
    })
  })

  it("names the session in the header the collector requires", async () => {
    await handler()(post(batch()))

    expect(forwarded().headers.get("x-faro-session-id")).toBe("s3ssion1d")
  })

  it("names the release from the server, never the browser", async () => {
    await browserErrorsHandler({ collectorUrl: COLLECTOR, appKey: APP_KEY, version: undefined })(post(batch()))

    expect(forwarded().body).toMatchObject({
      meta: {
        app: { name: "laneway-ui", environment: "production" },
      },
    })
    expect(forwarded().body).not.toMatchObject({
      meta: {
        app: {
          version: expect.anything() as unknown,
        },
      },
    })
  })

  it("carries no planted value, user agent, or client IP", async () => {
    await handler()(post(batch()))

    const { headers, body } = forwarded()
    const text = JSON.stringify({
      headers: [...headers],
      body,
    })
    for (const value of Object.values(PLANTED)) {
      expect(text).not.toContain(value)
    }
  })

  it("calls a page outside the app unmatched", async () => {
    await handler()(post(batch({
      meta: {
        ...batch().meta,
        page: { url: `${ORIGIN}/admin/${PLANTED.pathId}` },
      },
    })))

    expect(forwarded().body).toMatchObject({
      meta: {
        page: { url: "unmatched" },
      },
    })
  })

  it.each([
    ["source", "elsewhere"],
    ["apiTraceId", "not-hex"],
    [
      "apiTraceId",
      API_TRACE_ID.toUpperCase(),
    ],
    ["status", "404"],
    ["digest", PLANTED.email],
  ])("drops context %s when it is %s", async (key, value) => {
    await handler()(post(batch({
      exceptions: [
        appException({
          context: { [key]: value },
        }),
      ],
    })))

    expect(forwarded().body).toMatchObject({
      exceptions: [
        { context: {} },
      ],
    })
  })

  it("forwards only fields the inventory lists", async () => {
    await handler()(post(batch()))

    expect(LoggingInventory.documented().violations({
      browserPaths: paths(forwarded().body),
    })).toEqual([])
  })
})

describe("a batch the route drops", () => {
  it("forwards nothing and counts no_key without an app key", async () => {
    const response = await handler({ appKey: undefined })(post(batch()))

    expect(response.status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual(["no_key"])
  })

  it.each([
    [
      "another site",
      { origin: "https://evil.test" },
    ],
    [
      "no Origin",
      { origin: "" },
    ],
  ])("refuses a post from %s as bad_origin", async (_name, headers) => {
    const response = await handler()(post(batch(), headers))

    expect(response.status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual(["bad_origin"])
  })

  it("refuses a body over 64 KB as too_large", async () => {
    const response = await handler()(post(batch({
      padding: "x".repeat(64 * 1024),
    })))

    expect(response.status).toBe(413)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual(["too_large"])
  })

  it.each([
    ["not JSON", "{"],
    ["not a batch", "[1, 2]"],
  ])("refuses %s as unparseable", async (_name, body) => {
    const response = await handler()(post(body))

    expect(response.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual(["unparseable"])
  })

  it("counts no_app_frame for each exception with no frame of ours, and forwards nothing when none is left", async () => {
    const response = await handler()(post(batch({
      exceptions: [
        extensionException(),
        extensionException(),
      ],
    })))

    expect(response.status).toBe(202)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual(["no_app_frame", "no_app_frame"])
  })

  it("forwards nothing and counts no_session for a batch with no usable session id, since the collector refuses it", async () => {
    const response = await handler()(post(batch({
      meta: {
        ...batch().meta,
        session: { id: "not a session id" },
      },
    })))

    expect(response.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual(["no_session"])
  })

  it("forwards nothing, and counts nothing, for a batch with only logs", async () => {
    await handler()(post(batch({ exceptions: [] })))

    expect(fetchMock).not.toHaveBeenCalled()
    expect(await droppedReasons()).toEqual([])
  })

  it("lets one IP send 10 a minute, then counts ip_limit until the minute turns", async () => {
    const report = handler()
    for (let sent = 0; sent < 10; sent++) {
      expect((await report(post(batch()))).status).toBe(202)
    }

    const limited = await report(post(batch()))
    const otherIp = await report(post(batch(), { "cf-connecting-ip": "198.51.100.1" }))
    now += 60_000
    const nextMinute = await report(post(batch()))

    expect(limited.status).toBe(429)
    expect(limited.headers.get("retry-after")).toBe("60")
    expect(otherIp.status).toBe(202)
    expect(nextMinute.status).toBe(202)
    expect(await droppedReasons()).toEqual(["ip_limit"])
  })

  it("lets 60 a minute through in all, then counts global_limit", async () => {
    const report = handler()
    for (let sent = 0; sent < 60; sent++) {
      expect((await report(post(batch(), { "cf-connecting-ip": `198.51.100.${sent}` }))).status).toBe(202)
    }

    const limited = await report(post(batch(), { "cf-connecting-ip": "192.0.2.1" }))

    expect(limited.status).toBe(429)
    expect(await droppedReasons()).toEqual(["global_limit"])
  })

  it("starts every reason at zero, so Grafana sees the first drop after a boot as an increase", async () => {
    zeroDropReasons()

    const dropped = (await counted()).filter(counter => counter.name === "laneway_ui_faro_dropped")

    expect(dropped.map(counter => counter.value)).toEqual(dropped.map(() => 0))
    expect(dropped.map(counter => String(counter.tags.reason)).sort((a, b) => a.localeCompare(b))).toEqual([
      "bad_origin",
      "global_limit",
      "ip_limit",
      "no_app_frame",
      "no_key",
      "no_session",
      "too_large",
      "unparseable",
    ])
  })

  it("counts only tags the inventory lists", async () => {
    const report = handler()
    await report(post(batch(), { origin: "https://evil.test" }))
    await report(post("{"))
    await report(post(batch({
      exceptions: [
        extensionException(),
      ],
    })))
    await handler({ appKey: undefined })(post(batch()))
    const counters = await counted()

    expect(counters).toHaveLength(4)
    expect(LoggingInventory.documented().violations({ counters })).toEqual([])
  })
})
