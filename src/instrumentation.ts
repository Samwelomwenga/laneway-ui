import type { Instrumentation } from "next"
import { contentSecurityPolicy } from "@/lib/content-security-policy"
import { optionalEnv } from "@/lib/env"
import { digestOf } from "@/lib/telemetry/digest"
import { logServerError, standardMethod } from "@/lib/telemetry/server-log"

export async function register(): Promise<void> {
  if (optionalEnv("NEXT_RUNTIME") !== "nodejs") {
    return
  }
  try {
    contentSecurityPolicy()
  }
  catch (error) {
    // Next catches a throw from `register()` and keeps serving every request a 500.
    console.error(error)
    process.exit(1)
  }
  if (optionalEnv("OTEL_EXPORTER_OTLP_ENDPOINT") !== undefined) {
    const { startOtlpTelemetry } = await import("@/lib/telemetry/otlp")
    startOtlpTelemetry()
  }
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
