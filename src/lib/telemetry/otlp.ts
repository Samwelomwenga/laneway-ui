import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-proto"
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-proto"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto"
import { optionalEnv } from "@/lib/env"
import { zeroDropReasons } from "@/lib/telemetry/faro-proxy"
import { startTelemetry } from "@/lib/telemetry/pipeline"

/** The exporters read `OTEL_EXPORTER_OTLP_*` themselves. */
export function startOtlpTelemetry(): void {
  startTelemetry({
    logs: new OTLPLogExporter(),
    spans: new OTLPTraceExporter(),
    metrics: new OTLPMetricExporter(),
  }, {
    version: optionalEnv("VERSION"),
  })
  zeroDropReasons()
}
