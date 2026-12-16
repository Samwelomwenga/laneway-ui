import { optionalEnv } from "@/lib/env"
import { browserErrorsHandler } from "@/lib/telemetry/faro-proxy"

export const POST = browserErrorsHandler({
  collectorUrl: optionalEnv("FARO_COLLECTOR_URL"),
  appKey: optionalEnv("FARO_APP_KEY"),
  version: optionalEnv("VERSION"),
})
