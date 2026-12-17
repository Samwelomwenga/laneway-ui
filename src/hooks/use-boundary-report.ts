import type { ReportSource } from "@/lib/telemetry/report-sources"
import { useEffect } from "react"
import { reportError } from "@/lib/telemetry/browser-report"
import { digestOf } from "@/lib/telemetry/digest"

/** React 19 never rethrows an error a boundary catches, so Faro's `window` listener never sees it. */
export function useBoundaryReport(error: unknown, source: Exclude<ReportSource, "api">): void {
  useEffect(() => {
    reportError(error, {
      source,
      digest: digestOf(error),
    })
  }, [error, source])
}
