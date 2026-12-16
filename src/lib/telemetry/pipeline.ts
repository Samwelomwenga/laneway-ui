import type { Attributes, Context, SpanKind } from "@opentelemetry/api"
import type { ExportResult } from "@opentelemetry/core"
import type { LogRecordExporter } from "@opentelemetry/sdk-logs"
import type { PushMetricExporter } from "@opentelemetry/sdk-metrics"
import type { ReadableSpan, Sampler, SamplingResult, SpanExporter } from "@opentelemetry/sdk-trace"
import { RuntimeNodeInstrumentation } from "@opentelemetry/instrumentation-runtime-node"
import { defaultResource, resourceAttributesEnvDetector, resourceFromAttributes, serviceNameEnvDetector } from "@opentelemetry/resources"
import { BatchLogRecordProcessor } from "@opentelemetry/sdk-logs"
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics"
import { NodeSDK } from "@opentelemetry/sdk-node"
import { BatchSpanProcessor, ParentBasedSampler, SamplingDecision } from "@opentelemetry/sdk-trace"

const HEALTH_PATH = "/api/health"

export type TelemetryExporters = {
  logs: LogRecordExporter
  spans: SpanExporter
  metrics: PushMetricExporter
}

export type TelemetryPipeline = {
  flush: () => Promise<void>
  shutdown: () => Promise<void>
}

/** Next names its root span before routing, so only the raw `http.target` can say a request is a probe. */
class DropHealthProbes implements Sampler {
  shouldSample(_context: Context, _traceId: string, _name: string, _kind: SpanKind, attributes: Attributes): SamplingResult {
    const target = attributes["http.target"]
    return typeof target === "string" && target.split("?")[0] === HEALTH_PATH
      ? { decision: SamplingDecision.NOT_RECORD }
      : { decision: SamplingDecision.RECORD_AND_SAMPLED }
  }

  toString(): string {
    return "DropHealthProbes"
  }
}

function fetchOrigin(url: unknown): string | undefined {
  if (typeof url !== "string") {
    return undefined
  }
  try {
    return new URL(url).origin
  }
  catch {
    return "invalid"
  }
}

function scrubbed(span: ReadableSpan): ReadableSpan {
  const { "http.target": _target, ...attributes } = span.attributes
  const origin = fetchOrigin(attributes["http.url"])
  if (origin === undefined) {
    return Object.create(span, {
      attributes: { value: attributes },
    }) as ReadableSpan
  }
  const method = typeof attributes["http.method"] === "string"
    ? attributes["http.method"]
    : undefined
  return Object.create(span, {
    attributes: {
      value: { ...attributes, "http.url": origin },
    },
    name: {
      value: ["fetch", method, origin].filter(Boolean).join(" "),
    },
  }) as ReadableSpan
}

/** Next 16 puts the raw URL, query included, in `http.target`, and a fetch's whole URL in its span. */
class SpanScrub implements SpanExporter {
  private readonly inner: SpanExporter

  constructor(inner: SpanExporter) {
    this.inner = inner
  }

  export(spans: ReadableSpan[], resultCallback: (result: ExportResult) => void): void {
    this.inner.export(spans.map(scrubbed), resultCallback)
  }

  async shutdown(): Promise<void> {
    return this.inner.shutdown()
  }

  async forceFlush(): Promise<void> {
    return this.inner.forceFlush?.()
  }
}

export function startTelemetry(exporters: TelemetryExporters, { version }: { version: string | undefined }): TelemetryPipeline {
  const spanProcessor = new BatchSpanProcessor({
    exporter: new SpanScrub(exporters.spans),
  })
  const logProcessor = new BatchLogRecordProcessor({ exporter: exporters.logs })
  const metricReader = new PeriodicExportingMetricReader({ exporter: exporters.metrics })

  const sdk = new NodeSDK({
    resource: defaultResource().merge(resourceFromAttributes(version === undefined
      ? {}
      : { "service.version": version })),
    resourceDetectors: [resourceAttributesEnvDetector, serviceNameEnvDetector],
    // The UI joins the API's traces through the `traceId` the API returns, never an inbound `traceparent`.
    textMapPropagator: null,
    sampler: new ParentBasedSampler({
      root: new DropHealthProbes(),
    }),
    spanProcessors: [spanProcessor],
    logRecordProcessors: [logProcessor],
    metricReaders: [metricReader],
    instrumentations: [
      new RuntimeNodeInstrumentation(),
    ],
  })
  sdk.start()

  return {
    flush: async () => {
      await Promise.all([
        spanProcessor.forceFlush(),
        logProcessor.forceFlush(),
        metricReader.forceFlush(),
      ])
    },
    shutdown: async () => sdk.shutdown(),
  }
}
