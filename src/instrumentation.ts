import type { Instrumentation } from "next"
import { contentSecurityPolicy } from "@/lib/content-security-policy"
import { optionalEnv } from "@/lib/env"
import { digestOf } from "@/lib/telemetry/digest"
import { logServerError, standardMethod } from "@/lib/telemetry/server-log"

export async function register(): Promise<void> {
  // Next also compiles this file for the Edge Runtime, and drops the Node code there only inside this
  // literal `if`. An early return or `optionalEnv` keeps the code in, and the build warns about it.
  // eslint-disable-next-line node/no-process-env -- Next replaces the literal at compile time.
  if (process.env.NEXT_RUNTIME === "nodejs") {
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
