// @vitest-environment node
import type { Instrumentation } from "next"
import type { TelemetryPipeline } from "@/types/telemetry"
import { context, propagation, SpanKind, trace } from "@opentelemetry/api"
import { InMemoryLogRecordExporter } from "@opentelemetry/sdk-logs"
import { AggregationTemporality, InMemoryMetricExporter } from "@opentelemetry/sdk-metrics"
import { InMemorySpanExporter } from "@opentelemetry/sdk-trace"
import { NextRequest } from "next/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { onRequestError } from "@/instrumentation"
import { startTelemetry } from "@/lib/telemetry/pipeline"
import { routePattern } from "@/lib/telemetry/route-pattern"
import { proxy } from "@/proxy"
import { LoggingInventory } from "@/test/logging-inventory"

const PLANTED = {
  query: "planted-query-7c1e",
  returnTo: "planted-return-to-5d2a",
  pathId: "planted-path-id-93b4",
  cookie: "planted-cookie-61fe",
  userAgent: "planted-user-agent-2a8c",
  email: "planted.person@example.com",
}

const logs = new InMemoryLogRecordExporter()
const spans = new InMemorySpanExporter()
const metrics = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE)
let pipeline: TelemetryPipeline

beforeAll(() => {
  pipeline = startTelemetry({ logs, spans, metrics }, { version: "1.2.3" })
})

beforeEach(() => {
  logs.reset()
  spans.reset()
  metrics.reset()
})

afterAll(async () => {
  await pipeline.shutdown()
})

const plantedRequest: Parameters<Instrumentation.onRequestError>[1] = {
  path: `/w/${PLANTED.pathId}/b/b1?q=${PLANTED.query}&returnTo=${PLANTED.returnTo}&email=${encodeURIComponent(PLANTED.email)}`,
  method: "GET",
  headers: {
    "cookie": `__Host-Http-lnw_refresh=${PLANTED.cookie}`,
    "user-agent": PLANTED.userAgent,
    "x-email": PLANTED.email,
  },
}

const renderContext: Parameters<Instrumentation.onRequestError>[2] = {
  routerKind: "App Router",
  routePath: "/w/[workspaceId]/b/[boardId]",
  routeType: "render",
  renderSource: "react-server-components",
  revalidateReason: undefined,
}

function renderError(): Error {
  return Object.assign(new Error("Board render failed"), { digest: "2048315977" })
}

/** Opens the root span the way Next 16 does: raw `http.target` at start, the route name only at the end. */
async function nextRequest(method: string, target: string, handle: () => Promise<void>): Promise<string> {
  return trace.getTracer("next.js").startActiveSpan(method, {
    kind: SpanKind.SERVER,
    attributes: { "http.method": method, "http.target": target },
  }, async (span) => {
    await handle()
    const route = routePattern(target.split("?")[0] ?? "")
    span.setAttribute("next.route", route)
    span.updateName(`${method} ${route}`)
    span.end()
    return span.spanContext().traceId
  })
}

async function exported() {
  await pipeline.flush()
  return {
    logs: logs.getFinishedLogRecords(),
    spans: spans.getFinishedSpans(),
    metrics: metrics.getMetrics(),
  }
}

describe("requestFailed", () => {
  it("ships one Error record under Laneway.Ui.Server with the listed fields", async () => {
    await onRequestError(renderError(), plantedRequest, renderContext)

    const { logs: records } = await exported()

    expect(records).toHaveLength(1)
    const [record] = records
    expect(record?.instrumentationScope.name).toBe("Laneway.Ui.Server")
    expect(record?.eventName).toBe("RequestFailed")
    expect(record?.severityText).toBe("Error")
    expect(record?.attributes).toEqual({
      "digest": "2048315977",
      "method": "GET",
      "routePath": "/w/[workspaceId]/b/[boardId]",
      "routeType": "render",
      "routerKind": "App Router",
      "renderSource": "react-server-components",
      "exception.type": "Error",
      "exception.message": "Board render failed",
      "exception.stacktrace": expect.stringContaining("Board render failed") as string,
    })
    expect(record?.resource.attributes["service.version"]).toBe("1.2.3")
  })

  it("carries the trace of the request that failed", async () => {
    const traceId = await nextRequest("GET", plantedRequest.path, async () => {
      await onRequestError(renderError(), plantedRequest, renderContext)
    })

    const { logs: records } = await exported()

    expect(records[0]?.spanContext?.traceId).toBe(traceId)
  })

  it("calls a non-standard method other", async () => {
    await onRequestError(renderError(), { ...plantedRequest, method: "PROPFIND" }, renderContext)

    const { logs: records } = await exported()

    expect(records[0]?.attributes.method).toBe("other")
  })
})

function throwingProxyRequest(): NextRequest {
  const request = new NextRequest(`https://laneway.test${plantedRequest.path}`, {
    headers: plantedRequest.headers as Record<string, string>,
  })
  vi.spyOn(request.cookies, "get").mockImplementation(() => {
    throw new TypeError("Cookie store broke")
  })
  return request
}

describe("proxyFailed", () => {
  it("ships one Error record with the route pattern, then rethrows", async () => {
    expect(() => proxy(throwingProxyRequest())).toThrow("Cookie store broke")

    const { logs: records } = await exported()

    expect(records).toHaveLength(1)
    const [record] = records
    expect(record?.instrumentationScope.name).toBe("Laneway.Ui.Server")
    expect(record?.eventName).toBe("ProxyFailed")
    expect(record?.severityText).toBe("Error")
    expect(record?.attributes).toEqual({
      "method": "GET",
      "route": "/w/[workspaceId]/b/[boardId]",
      "exception.type": "TypeError",
      "exception.message": "Cookie store broke",
      "exception.stacktrace": expect.stringContaining("Cookie store broke") as string,
    })
  })
})

describe("spans", () => {
  it("drops a health probe with every span under it", async () => {
    await nextRequest("GET", "/api/health?probe=1", async () => {
      trace.getTracer("next.js").startActiveSpan("start response", span => span.end())
    })

    const { spans: shipped } = await exported()

    expect(shipped).toEqual([])
  })

  it("ships every other span without http.target, and a fetch with only its origin", async () => {
    await nextRequest("GET", plantedRequest.path, async () => {
      const span = trace.getTracer("next.js").startSpan(`fetch GET https://storage.test/a?q=${PLANTED.query}`, {
        kind: SpanKind.CLIENT,
        attributes: {
          "next.span_name": `fetch GET https://storage.test/a?q=${PLANTED.query}`,
          "http.url": `https://storage.test/a?q=${PLANTED.query}`,
          "http.method": "GET",
        },
      })
      span.end()
    })

    const { spans: shipped } = await exported()

    expect(shipped.map(span => span.name).toSorted((a, b) => a.localeCompare(b))).toEqual(["fetch GET https://storage.test", "GET /w/[workspaceId]/b/[boardId]"])
    expect(shipped.flatMap(span => Object.keys(span.attributes))).not.toContain("http.target")
    const fetchSpan = shipped.find(span => span.kind === SpanKind.CLIENT)
    expect(fetchSpan?.attributes["http.url"]).toBe("https://storage.test")
    expect(fetchSpan?.attributes["next.span_name"]).toBe("fetch GET https://storage.test")
    expect(JSON.stringify(shipped.map(span => span.attributes))).not.toContain(PLANTED.query)
  })
})

describe("trace context", () => {
  it("never joins an inbound traceparent, and sends none on our own fetches", () => {
    const inbound = { traceparent: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01" }

    const extracted = propagation.extract(context.active(), inbound)
    const outbound: Record<string, string> = {}
    trace.getTracer("next.js").startActiveSpan("fetch GET https://api.test", (span) => {
      propagation.inject(context.active(), outbound)
      span.end()
    })

    expect(trace.getSpanContext(extracted)).toBeUndefined()
    expect(outbound).toEqual({})
  })
})

describe("the canary", () => {
  it("lets no planted value reach any export", async () => {
    await nextRequest("GET", plantedRequest.path, async () => {
      await onRequestError(renderError(), plantedRequest, renderContext)
      expect(() => proxy(throwingProxyRequest())).toThrow()
    })

    const { logs: records, spans: shipped, metrics: collected } = await exported()
    const text = JSON.stringify({
      logs: records.map(record => [record.body, record.attributes, record.resource.attributes]),
      spans: shipped.map(span => [
        span.name,
        span.attributes,
        span.events,
        span.status,
        span.resource.attributes,
      ]),
      metrics: collected,
    })

    for (const value of Object.values(PLANTED)) {
      expect(text).not.toContain(value)
    }
  })

  it("ships only what the inventory lists", async () => {
    await onRequestError(renderError(), plantedRequest, renderContext)
    await onRequestError(renderError(), plantedRequest, { ...renderContext, routeType: "route", renderSource: undefined })
    expect(() => proxy(throwingProxyRequest())).toThrow()

    const { logs: records } = await exported()

    expect(records).toHaveLength(3)
    expect(LoggingInventory.documented().violations({
      logs: records.map(record => ({
        scope: record.instrumentationScope.name,
        event: record.eventName,
        keys: Object.keys(record.attributes),
      })),
    })).toEqual([])
  })
})
