import type { Instrumentation } from "next"
import { optionalEnv } from "@/lib/env"
import { logServerError, standardMethod } from "@/lib/telemetry/server-log"

export async function register(): Promise<void> {
  if (optionalEnv("NEXT_RUNTIME") === "nodejs" && optionalEnv("OTEL_EXPORTER_OTLP_ENDPOINT") !== undefined) {
    const { startOtlpTelemetry } = await import("@/lib/telemetry/otlp")
    startOtlpTelemetry()
  }
}

function digestOf(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string"
    ? error.digest
    : undefined
}

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logServerError("RequestFailed", error, {
    digest: digestOf(error),
    method: standardMethod(request.method),
    routePath: context.routePath,
    routeType: context.routeType,
    routerKind: context.routerKind,
    renderSource: context.renderSource,
  })
}
