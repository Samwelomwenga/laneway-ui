import { ErrorsInstrumentation, faro, initializeFaro, sdkMeta, SessionInstrumentation } from "@grafana/faro-web-sdk"

export type ReportSource = "route-boundary" | "global-boundary" | "api"

export type ReportContext = {
  source: ReportSource
  digest?: string
  apiTraceId?: string
  status?: string
}

/** Posts to the UI's own report route, which forwards to the collector and adds the release. Faro's default metas would send the full URL and the user agent. */
export function startBrowserReports(): void {
  initializeFaro({
    url: "/api/browser-errors",
    app: {
      name: "laneway-ui",
      environment: "production",
    },
    instrumentations: [
      new ErrorsInstrumentation(),
      new SessionInstrumentation(),
    ],
    metas: [
      sdkMeta,
      () => ({
        page: { url: `${location.origin}${location.pathname}` },
      }),
    ],
    sessionTracking: { enabled: true, persistent: false },
  })
}

/** Does nothing until `startBrowserReports` runs, so the server and tests can call it freely. */
export function reportError(error: unknown, context: ReportContext): void {
  const definedContext = Object.fromEntries(Object.entries(context).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
  faro.api.pushError(error instanceof Error
    ? error
    : new Error(String(error)), { context: definedContext })
}
