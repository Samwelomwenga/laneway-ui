import type { AnyValue } from "@opentelemetry/api"
import { logs, SeverityNumber } from "@opentelemetry/api"

export const SERVER_SCOPE = "Laneway.Ui.Server"

const STANDARD_METHODS: ReadonlySet<string> = new Set([
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "TRACE",
  "CONNECT",
])

type Fields = Record<string, AnyValue | undefined>

export function standardMethod(method: string): string {
  return STANDARD_METHODS.has(method)
    ? method
    : "other"
}

function definedOnly(fields: Fields): Record<string, AnyValue> {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined))
}

export function logServerError(eventName: "RequestFailed" | "ProxyFailed", exception: unknown, fields: Fields): void {
  logs.getLogger(SERVER_SCOPE).emit({
    eventName,
    severityNumber: SeverityNumber.ERROR,
    severityText: "Error",
    exception,
    attributes: definedOnly(fields),
  })
}
